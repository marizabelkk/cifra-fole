package br.com.cifrafole.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZoneOffset;

import br.com.cifrafole.common.Erros;
import br.com.cifrafole.common.MuitasTentativasException;
import br.com.cifrafole.config.CifrafoleProperties.Limite;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpStatus;

/** Janela deslizante do limite de tentativas, com relógio controlado (sem Spring). */
class LimiteTentativasTest {

	/** Relógio que o teste avança à mão. */
	static final class RelogioFalso extends Clock {
		Instant agora = Instant.parse("2026-12-01T12:00:00Z");

		void avancar(Duration d) {
			agora = agora.plus(d);
		}

		@Override
		public ZoneId getZone() {
			return ZoneOffset.UTC;
		}

		@Override
		public Clock withZone(ZoneId zone) {
			return this;
		}

		@Override
		public Instant instant() {
			return agora;
		}
	}

	RelogioFalso relogio;
	LimiteTentativas limite;

	@BeforeEach
	void prepara() {
		relogio = new RelogioFalso();
		limite = new LimiteTentativas(new Limite(5, 20, Duration.ofMinutes(1)), relogio);
	}

	private void tentativas(int n, String rota, String email, String ip) {
		for (int i = 0; i < n; i++) limite.registrar(rota, email, ip);
	}

	@Test
	void cincoPorEmailPorMinutoEASextaDa429ComTempoDeEspera() {
		tentativas(5, "login", "ana@exemplo.com", "10.0.0.1");
		relogio.avancar(Duration.ofSeconds(20));
		assertThatThrownBy(() -> limite.registrar("login", "ana@exemplo.com", "10.0.0.2"))
				.isInstanceOfSatisfying(MuitasTentativasException.class, e -> {
					assertThat(e.status()).isEqualTo(HttpStatus.TOO_MANY_REQUESTS);
					assertThat(e.codigo()).isEqualTo(Erros.MUITAS_TENTATIVAS);
					assertThat(e.esperaSegundos()).isEqualTo(40);
					assertThat(e.getMessage()).contains("40 segundos");
				});
	}

	@Test
	void oEmailNaoDiferenciaMaiusculasNemEspacos() {
		tentativas(5, "login", "Ana@Exemplo.com", "10.0.0.1");
		assertThatThrownBy(() -> limite.registrar("login", "  ana@exemplo.COM ", "10.0.0.9"))
				.isInstanceOf(MuitasTentativasException.class);
	}

	@Test
	void vintePorIpPorMinutoMesmoComEmailsDiferentes() {
		for (int i = 0; i < 20; i++) limite.registrar("cadastro", "p" + i + "@exemplo.com", "10.0.0.1");
		assertThatThrownBy(() -> limite.registrar("cadastro", "nova@exemplo.com", "10.0.0.1"))
				.isInstanceOf(MuitasTentativasException.class);
		// Outro IP continua livre.
		assertThatCode(() -> limite.registrar("cadastro", "nova@exemplo.com", "10.0.0.2")).doesNotThrowAnyException();
	}

	@Test
	void aJanelaDesliza() {
		tentativas(3, "login", "ana@exemplo.com", "10.0.0.1");
		relogio.avancar(Duration.ofSeconds(30));
		tentativas(2, "login", "ana@exemplo.com", "10.0.0.1");
		assertThatThrownBy(() -> limite.registrar("login", "ana@exemplo.com", "10.0.0.1"))
				.isInstanceOf(MuitasTentativasException.class);
		// Um minuto depois das 3 primeiras, elas saem da janela: cabem mais 3.
		relogio.avancar(Duration.ofSeconds(30));
		tentativas(3, "login", "ana@exemplo.com", "10.0.0.1");
		assertThatThrownBy(() -> limite.registrar("login", "ana@exemplo.com", "10.0.0.1"))
				.isInstanceOfSatisfying(MuitasTentativasException.class,
						e -> assertThat(e.esperaSegundos()).isEqualTo(30));
	}

	@Test
	void tentativaRecusadaNaoContaNemEstendeOBloqueio() {
		tentativas(5, "login", "ana@exemplo.com", "10.0.0.1");
		for (int i = 0; i < 10; i++) {
			relogio.avancar(Duration.ofSeconds(5));
			assertThatThrownBy(() -> limite.registrar("login", "ana@exemplo.com", "10.0.0.1"))
					.isInstanceOf(MuitasTentativasException.class);
		}
		relogio.avancar(Duration.ofSeconds(10));
		assertThatCode(() -> limite.registrar("login", "ana@exemplo.com", "10.0.0.1")).doesNotThrowAnyException();
		// As recusadas também não gastaram o limite do IP.
		for (int i = 0; i < 18; i++) limite.registrar("login", "x" + i + "@exemplo.com", "10.0.0.1");
	}

	@Test
	void loginECadastroContamSeparado() {
		tentativas(5, "login", "ana@exemplo.com", "10.0.0.1");
		assertThatCode(() -> limite.registrar("cadastro", "ana@exemplo.com", "10.0.0.1")).doesNotThrowAnyException();
	}

	@Test
	void esperaNuncaEZeroSegundos() {
		tentativas(5, "login", "ana@exemplo.com", "10.0.0.1");
		relogio.avancar(Duration.ofMillis(59_900));
		assertThatThrownBy(() -> limite.registrar("login", "ana@exemplo.com", "10.0.0.1"))
				.isInstanceOfSatisfying(MuitasTentativasException.class,
						e -> assertThat(e.esperaSegundos()).isEqualTo(1));
	}

	@Test
	void aLimpezaTiraDaMemoriaAsChavesVencidas() {
		tentativas(2, "login", "ana@exemplo.com", "10.0.0.1");
		assertThat(limite.chaves()).isEqualTo(2);
		relogio.avancar(Duration.ofSeconds(61));
		limite.limpar();
		assertThat(limite.chaves()).isZero();
	}
}
