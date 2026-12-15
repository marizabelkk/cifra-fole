package br.com.cifrafole.youtube;

import java.net.URI;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Function;
import java.util.regex.Pattern;

import br.com.cifrafole.config.CifrafoleProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.client.JdkClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.util.HtmlUtils;
import org.springframework.web.util.UriBuilder;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Chamadas à YouTube Data API v3. A chave vai num cabeçalho, e não na URL, para não
 * aparecer em logs nem em mensagens de erro.
 */
@Component
class YoutubeClient {

	static final int MAX_RESULTADOS = 5;

	private static final Logger log = LoggerFactory.getLogger(YoutubeClient.class);
	private static final Pattern ID = Pattern.compile("[A-Za-z0-9_-]{11}");
	/** Controles e marcas que invertem a direção do texto (podem disfarçar um título). */
	private static final Pattern INVISIVEIS = Pattern.compile("[\\p{Cc}\\u202A-\\u202E\\u2066-\\u2069]+");
	private static final int TEXTO_MAX = 200;

	private final String chave;
	private final RestClient http;
	private final JsonMapper json;

	YoutubeClient(CifrafoleProperties props, JsonMapper json) {
		this.chave = props.youtube().chave().strip();
		this.json = json;
		var fabrica = new JdkClientHttpRequestFactory(
				HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(3)).build());
		fabrica.setReadTimeout(Duration.ofSeconds(6));
		this.http = RestClient.builder().baseUrl(props.youtube().url()).requestFactory(fabrica).build();
	}

	boolean configurado() {
		return !chave.isEmpty();
	}

	/** search.list: até 5 vídeos que podem tocar fora do YouTube, ainda sem a duração. */
	List<VideoDto> buscar(String consulta) {
		JsonNode corpo = chamar(uri -> uri.path("/search")
				.queryParam("part", "snippet")
				.queryParam("type", "video")
				.queryParam("videoEmbeddable", "true")
				.queryParam("maxResults", MAX_RESULTADOS)
				.queryParam("regionCode", "BR")
				.queryParam("relevanceLanguage", "pt")
				.queryParam("q", "{q}")
				.build(consulta));
		List<VideoDto> videos = new ArrayList<>();
		for (JsonNode item : corpo.path("items")) {
			String id = item.path("id").path("videoId").asString("");
			JsonNode dados = item.path("snippet");
			String titulo = texto(dados.path("title").asString(""));
			if (!ID.matcher(id).matches() || titulo.isEmpty() || videos.size() == MAX_RESULTADOS) continue;
			videos.add(new VideoDto(id, titulo, texto(dados.path("channelTitle").asString("")),
					miniatura(dados.path("thumbnails").path("medium").path("url").asString("")), null));
		}
		return List.copyOf(videos);
	}

	/** videos.list: a duração de todos os vídeos numa chamada só (id → "4:12"). */
	Map<String, String> duracoes(List<String> ids) {
		JsonNode corpo = chamar(uri -> uri.path("/videos")
				.queryParam("part", "contentDetails")
				.queryParam("id", "{ids}")
				.build(String.join(",", ids)));
		Map<String, String> duracoes = new HashMap<>();
		for (JsonNode item : corpo.path("items")) {
			String duracao = duracao(item.path("contentDetails").path("duration").asString(""));
			if (duracao != null) duracoes.put(item.path("id").asString(""), duracao);
		}
		return duracoes;
	}

	private JsonNode chamar(Function<UriBuilder, URI> uri) {
		try {
			return http.get().uri(uri).header("X-Goog-Api-Key", chave).exchange((req, res) -> {
				String corpo = new String(res.getBody().readAllBytes(), StandardCharsets.UTF_8);
				int status = res.getStatusCode().value();
				if (status == 200) return json.readTree(corpo);
				JsonNode erro = lerErro(corpo);
				String motivo = erro.path("errors").path(0).path("reason").asString("");
				log.warn("YouTube respondeu {} ({})", status, motivo);
				throw cotaDoDia(motivo, erro) ? new CotaEsgotadaException() : new IndisponivelException();
			});
		}
		catch (RestClientException | JacksonException e) {
			log.warn("Falha ao falar com o YouTube: {}", e.getClass().getSimpleName());
			throw new IndisponivelException();
		}
	}

	private JsonNode lerErro(String corpo) {
		try {
			return json.readTree(corpo).path("error");
		}
		catch (JacksonException e) {
			return json.createObjectNode();
		}
	}

	/** Cota do dia, e não só excesso de pedidos por minuto (que passa logo). */
	private static boolean cotaDoDia(String motivo, JsonNode erro) {
		return motivo.equals("quotaExceeded") || motivo.equals("dailyLimitExceeded")
				|| erro.toString().toLowerCase(Locale.ROOT).replace(" ", "").contains("perday");
	}

	/** O YouTube manda o título com códigos HTML ("&amp;amp;"): vira texto puro, sem invisíveis. */
	static String texto(String bruto) {
		String s = INVISIVEIS.matcher(HtmlUtils.htmlUnescape(bruto)).replaceAll(" ").strip();
		return s.codePointCount(0, s.length()) <= TEXTO_MAX ? s
				: s.substring(0, s.offsetByCodePoints(0, TEXTO_MAX - 1)) + "…";
	}

	/** Só imagens https dos servidores do YouTube. */
	static String miniatura(String url) {
		try {
			URI u = URI.create(url);
			return "https".equals(u.getScheme()) && u.getHost() != null && u.getHost().endsWith(".ytimg.com") ? url : null;
		}
		catch (IllegalArgumentException e) {
			return null;
		}
	}

	/** "PT4M12S" → "4:12"; "PT1H2M3S" → "1:02:03". Nulo se for zero (ao vivo) ou inválida. */
	static String duracao(String iso) {
		try {
			long s = Duration.parse(iso).toSeconds();
			if (s <= 0) return null;
			return s < 3600 ? "%d:%02d".formatted(s / 60, s % 60)
					: "%d:%02d:%02d".formatted(s / 3600, s % 3600 / 60, s % 60);
		}
		catch (DateTimeParseException e) {
			return null;
		}
	}

	static class CotaEsgotadaException extends RuntimeException {
	}

	static class IndisponivelException extends RuntimeException {
	}
}
