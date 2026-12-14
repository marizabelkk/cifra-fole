package br.com.cifrafole.auth;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import br.com.cifrafole.IntegrationTest;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.ResultActions;

/**
 * Limite de tentativas pela API, com os valores de produção (5 por e-mail, 20 por IP).
 * Cada teste usa e-mails e IPs próprios, porque o contador é o mesmo durante a classe.
 */
@TestPropertySource(properties = { "cifrafole.limite.por-email=5", "cifrafole.limite.por-ip=20" })
class LimiteTentativasApiTest extends IntegrationTest {

	private ResultActions postar(String caminho, String ip, String corpo) throws Exception {
		return mvc.perform(post(caminho)
				.with(r -> {
					r.setRemoteAddr(ip);
					return r;
				})
				.contentType(MediaType.APPLICATION_JSON)
				.content(corpo));
	}

	private static String email() {
		return "limite-" + UUID.randomUUID() + "@exemplo.com";
	}

	@Test
	void loginComSenhaErradaSeisVezesDa429ParaOEmail() throws Exception {
		String email = email();
		for (int i = 0; i < 5; i++) {
			postar("/api/auth/login", "10.1.0.1", json("email", email, "senha", "senha-errada-" + i))
					.andExpect(status().isUnauthorized());
		}
		postar("/api/auth/login", "10.1.0.1", json("email", email, "senha", "outra-senha"))
				.andExpect(status().isTooManyRequests())
				.andExpect(header().exists("Retry-After"))
				.andExpect(jsonPath("$.codigo").value("muitas_tentativas"))
				.andExpect(jsonPath("$.mensagem").isNotEmpty());
		// Trocar de IP não ajuda: o limite é por e-mail também.
		postar("/api/auth/login", "10.1.0.2", json("email", email, "senha", "outra-senha"))
				.andExpect(status().isTooManyRequests());
		// Outro e-mail do mesmo IP continua sendo atendido normalmente.
		postar("/api/auth/login", "10.1.0.1", json("email", email(), "senha", "qualquer-uma"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void mesmoComASenhaCertaOLoginBloqueadoDa429() throws Exception {
		String email = email();
		postar("/api/auth/cadastro", "10.2.0.1", json("nome", "Ana", "email", email, "senha", "senha-boa-123"))
				.andExpect(status().isCreated());
		for (int i = 0; i < 5; i++) {
			postar("/api/auth/login", "10.2.0.2", json("email", email, "senha", "errada-" + i))
					.andExpect(status().isUnauthorized());
		}
		postar("/api/auth/login", "10.2.0.2", json("email", email, "senha", "senha-boa-123"))
				.andExpect(status().isTooManyRequests());
	}

	@Test
	void vinteCadastrosPorIpEOVigesimoPrimeiroDa429() throws Exception {
		for (int i = 0; i < 20; i++) {
			postar("/api/auth/cadastro", "10.3.0.1", json("nome", "Pessoa", "email", email(), "senha", "senha-boa-123"))
					.andExpect(status().isCreated());
		}
		postar("/api/auth/cadastro", "10.3.0.1", json("nome", "Pessoa", "email", email(), "senha", "senha-boa-123"))
				.andExpect(status().isTooManyRequests())
				.andExpect(jsonPath("$.codigo").value("muitas_tentativas"));
		// O login conta à parte.
		postar("/api/auth/login", "10.3.0.1", json("email", email(), "senha", "qualquer-uma"))
				.andExpect(status().isUnauthorized());
	}

	@Test
	void requisicaoInvalidaNaoGastaTentativa() throws Exception {
		String email = email();
		for (int i = 0; i < 8; i++) {
			postar("/api/auth/login", "10.4.0.1", json("email", email, "senha", ""))
					.andExpect(status().isBadRequest());
		}
		postar("/api/auth/login", "10.4.0.1", json("email", email, "senha", "qualquer-uma"))
				.andExpect(status().isUnauthorized());
	}
}
