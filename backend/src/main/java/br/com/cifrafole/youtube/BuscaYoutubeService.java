package br.com.cifrafole.youtube;

import java.text.Normalizer;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

import br.com.cifrafole.common.ApiException;
import br.com.cifrafole.common.Erros;
import br.com.cifrafole.config.CifrafoleProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

/**
 * Busca de vídeos gastando o mínimo da cota do YouTube (poucas buscas por dia para o app
 * inteiro): cache por consulta, limite por pessoa e, com a cota esgotada, nenhuma chamada
 * até ela zerar.
 *
 * <p>Tudo em memória, como em LimiteTentativas: a API roda numa instância só, e reiniciar
 * zera o cache e a contagem (a cota do próprio YouTube continua sendo o teto).
 */
@Service
class BuscaYoutubeService {

	static final int MAX_CACHE = 500;
	private static final int CONSULTA_MIN = 2;
	private static final int CONSULTA_MAX = 200;
	private static final Duration DIA = Duration.ofHours(24);
	/** A cota do YouTube zera à meia-noite deste fuso. */
	private static final ZoneId FUSO_DA_COTA = ZoneId.of("America/Los_Angeles");

	private static final Logger log = LoggerFactory.getLogger(BuscaYoutubeService.class);

	private record Guardado(List<VideoDto> videos, boolean comDuracoes, Instant expira) {
	}

	private final YoutubeClient youtube;
	private final int buscasPorDia;
	private final Duration validade;
	private final Clock clock;

	// Protegidos por synchronized(this); a chamada ao YouTube fica sempre fora da trava.
	private final Map<String, Guardado> cache = new LinkedHashMap<>(16, 0.75f, true) {
		@Override
		protected boolean removeEldestEntry(Map.Entry<String, Guardado> maisAntigo) {
			return size() > MAX_CACHE;
		}
	};
	private final Map<UUID, Deque<Instant>> buscas = new HashMap<>();
	private Instant semCotaAte = Instant.MIN;

	@Autowired
	BuscaYoutubeService(YoutubeClient youtube, CifrafoleProperties props) {
		this(youtube, props.youtube().buscasPorDia(), props.youtube().cache(), Clock.systemUTC());
	}

	BuscaYoutubeService(YoutubeClient youtube, int buscasPorDia, Duration validade, Clock clock) {
		this.youtube = youtube;
		this.buscasPorDia = buscasPorDia;
		this.validade = validade;
		this.clock = clock;
	}

	List<VideoDto> buscar(UUID usuario, String q) {
		String consulta = q.replaceAll("[\\s\\p{Cc}]+", " ").strip();
		if (consulta.length() < CONSULTA_MIN || consulta.length() > CONSULTA_MAX) {
			throw new ApiException(HttpStatus.BAD_REQUEST, Erros.DADOS_INVALIDOS,
					"q: deve ter de " + CONSULTA_MIN + " a " + CONSULTA_MAX + " caracteres");
		}
		String chave = normalizar(consulta);

		Guardado guardado = doCache(chave);
		if (guardado != null) {
			// A duração falhou antes: tenta só ela de novo, sem gastar outra busca.
			return guardado.comDuracoes() ? guardado.videos() : completar(chave, guardado.videos(), guardado.expira());
		}
		if (!youtube.configurado()) throw indisponivel();
		reservar(usuario);

		List<VideoDto> videos;
		try {
			videos = youtube.buscar(consulta);
		}
		catch (YoutubeClient.CotaEsgotadaException e) {
			marcarSemCota();
			throw semCota();
		}
		catch (YoutubeClient.IndisponivelException e) {
			throw indisponivel();
		}
		return completar(chave, videos, clock.instant().plus(validade));
	}

	/** Põe as durações e guarda no cache. Sem elas, os vídeos valem do mesmo jeito. */
	private List<VideoDto> completar(String chave, List<VideoDto> videos, Instant expira) {
		List<VideoDto> prontos = videos;
		boolean comDuracoes = true;
		if (!videos.isEmpty()) {
			try {
				Map<String, String> duracoes = youtube.duracoes(videos.stream().map(VideoDto::youtubeId).toList());
				prontos = videos.stream().map(v -> v.comDuracao(duracoes.get(v.youtubeId()))).toList();
			}
			catch (YoutubeClient.CotaEsgotadaException | YoutubeClient.IndisponivelException e) {
				// É outra cota: não bloqueia as buscas.
				log.warn("Vídeos sem duração desta vez");
				comDuracoes = false;
			}
		}
		synchronized (this) {
			cache.put(chave, new Guardado(prontos, comDuracoes, expira));
		}
		return prontos;
	}

	private synchronized Guardado doCache(String chave) {
		Guardado g = cache.get(chave);
		if (g != null && !g.expira().isAfter(clock.instant())) {
			cache.remove(chave);
			return null;
		}
		return g;
	}

	/** Confere a cota e o limite da pessoa, e conta esta busca. */
	private synchronized void reservar(UUID usuario) {
		Instant agora = clock.instant();
		if (agora.isBefore(semCotaAte)) throw semCota();
		Instant limite = agora.minus(DIA);
		buscas.values().forEach(fila -> {
			while (!fila.isEmpty() && !fila.peekFirst().isAfter(limite)) fila.pollFirst();
		});
		buscas.values().removeIf(Deque::isEmpty);
		Deque<Instant> fila = buscas.computeIfAbsent(usuario, u -> new ArrayDeque<>());
		if (fila.size() >= buscasPorDia) {
			throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, Erros.LIMITE_BUSCAS,
					"Você já fez " + buscasPorDia + " buscas nas últimas 24 horas. Cole o link manualmente.");
		}
		fila.addLast(agora);
	}

	private synchronized void marcarSemCota() {
		semCotaAte = clock.instant().atZone(FUSO_DA_COTA).toLocalDate().plusDays(1)
				.atStartOfDay(FUSO_DA_COTA).toInstant();
		log.warn("Cota de buscas do YouTube esgotada até {}", semCotaAte);
	}

	/** "Asa  Branca" e "asa branca" são a mesma busca; acentos também não contam. */
	private static String normalizar(String consulta) {
		return Normalizer.normalize(consulta, Normalizer.Form.NFD).replaceAll("\\p{M}+", "").toLowerCase(Locale.ROOT);
	}

	private static ApiException semCota() {
		return new ApiException(HttpStatus.SERVICE_UNAVAILABLE, Erros.COTA_YOUTUBE,
				"Busca de vídeos indisponível hoje. Cole o link manualmente.");
	}

	private static ApiException indisponivel() {
		return new ApiException(HttpStatus.SERVICE_UNAVAILABLE, Erros.YOUTUBE_INDISPONIVEL,
				"Não foi possível buscar vídeos agora. Cole o link manualmente.");
	}
}
