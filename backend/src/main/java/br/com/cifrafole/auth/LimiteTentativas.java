package br.com.cifrafole.auth;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;

import br.com.cifrafole.common.MuitasTentativasException;
import br.com.cifrafole.config.CifrafoleProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/**
 * Limite de tentativas no login e no cadastro, contra adivinhação de senha e cadastro
 * em massa. Janela deslizante em memória: cada rota conta à parte, por e-mail e por IP
 * (padrão: 5 por e-mail e 20 por IP a cada minuto). Passou do limite, responde 429.
 *
 * <p>Fica em memória de propósito: a API roda numa instância só. Se um dia houver mais
 * de uma, cada instância conta separado (o limite fica mais frouxo, não quebra nada).
 *
 * <p>Tentativas recusadas não contam: quem insiste não estende o próprio bloqueio.
 */
@Component
public class LimiteTentativas {

	/** Acima disso, a memória é limpa (protege contra muitos e-mails ou IPs inventados). */
	static final int MAX_CHAVES = 100_000;

	private static final Logger log = LoggerFactory.getLogger(LimiteTentativas.class);

	private final int porEmail;
	private final int porIp;
	private final Duration janela;
	private final Clock clock;
	private final Map<String, Deque<Instant>> tentativas = new HashMap<>();

	@Autowired
	LimiteTentativas(CifrafoleProperties props) {
		this(props.limite(), Clock.systemUTC());
	}

	LimiteTentativas(CifrafoleProperties.Limite limite, Clock clock) {
		this.porEmail = limite.porEmail();
		this.porIp = limite.porIp();
		this.janela = limite.janela();
		this.clock = clock;
	}

	/**
	 * Registra uma tentativa na rota ("login", "cadastro"). Se o e-mail ou o IP já
	 * passaram do limite, lança {@link MuitasTentativasException} e não conta nada.
	 */
	public synchronized void registrar(String rota, String email, String ip) {
		Instant agora = clock.instant();
		String chaveEmail = email == null || email.isBlank() ? null
				: rota + ":email:" + email.strip().toLowerCase(Locale.ROOT);
		String chaveIp = ip == null || ip.isBlank() ? null : rota + ":ip:" + ip;

		long espera = Math.max(esperaSegundos(chaveEmail, porEmail, agora), esperaSegundos(chaveIp, porIp, agora));
		if (espera > 0) {
			throw new MuitasTentativasException(espera);
		}
		if (tentativas.size() >= MAX_CHAVES) {
			limparVencidas(agora);
			if (tentativas.size() >= MAX_CHAVES) {
				log.warn("Limite de tentativas: {} chaves na memória, limpando tudo", tentativas.size());
				tentativas.clear();
			}
		}
		contar(chaveEmail, agora);
		contar(chaveIp, agora);
	}

	/** Segundos até liberar a chave (0 se ainda cabe uma tentativa). */
	private long esperaSegundos(String chave, int limite, Instant agora) {
		if (chave == null) return 0;
		Deque<Instant> fila = tentativas.get(chave);
		if (fila == null) return 0;
		descartarVencidas(fila, agora);
		if (fila.size() < limite) return 0;
		Duration falta = Duration.between(agora, fila.peekFirst().plus(janela));
		// Arredonda para cima: nunca mandar esperar 0 segundos.
		return Math.max(1, (falta.toMillis() + 999) / 1000);
	}

	private void contar(String chave, Instant agora) {
		if (chave != null) tentativas.computeIfAbsent(chave, k -> new ArrayDeque<>()).addLast(agora);
	}

	private void descartarVencidas(Deque<Instant> fila, Instant agora) {
		Instant limite = agora.minus(janela);
		while (!fila.isEmpty() && !fila.peekFirst().isAfter(limite)) {
			fila.pollFirst();
		}
	}

	private void limparVencidas(Instant agora) {
		tentativas.values().forEach(fila -> descartarVencidas(fila, agora));
		tentativas.values().removeIf(Deque::isEmpty);
	}

	/** Tira da memória as chaves sem tentativas na janela. */
	@Scheduled(fixedDelayString = "${cifrafole.limite.janela:1m}")
	public synchronized void limpar() {
		limparVencidas(clock.instant());
	}

	/** Quantas chaves estão na memória (para os testes). */
	synchronized int chaves() {
		return tentativas.size();
	}
}
