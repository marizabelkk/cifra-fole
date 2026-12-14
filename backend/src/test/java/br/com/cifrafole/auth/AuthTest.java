package br.com.cifrafole.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.cifrafole.IntegrationTest;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.ResultActions;

/** Cadastro, login, renovação e saída. */
class AuthTest extends IntegrationTest {

	@Autowired
	JdbcTemplate jdbc;

	private ResultActions postar(String caminho, String corpo) throws Exception {
		return mvc.perform(post(caminho).contentType(MediaType.APPLICATION_JSON).content(corpo));
	}

	@Nested
	class Cadastro {

		@Test
		void criaAContaJaLogadaENormalizaOEmail() throws Exception {
			postar("/api/auth/cadastro", json("nome", "  Maria  ", "email", "  Maria.Cadastro@Exemplo.COM ", "senha", "senha-boa-123"))
					.andExpect(status().isCreated())
					.andExpect(jsonPath("$.token").isNotEmpty())
					.andExpect(jsonPath("$.expiraEm").isNotEmpty())
					.andExpect(jsonPath("$.refreshToken").isNotEmpty())
					.andExpect(jsonPath("$.usuario.nome").value("Maria"))
					.andExpect(jsonPath("$.usuario.email").value("maria.cadastro@exemplo.com"))
					.andExpect(jsonPath("$.usuario.senhaHash").doesNotExist());
		}

		@Test
		void guardaASenhaSoComoBcryptEORefreshSoComoHash() throws Exception {
			Sessao s = novaConta("Ana");
			String hash = jdbc.queryForObject("select senha_hash from usuario where id = ?", String.class, s.id());
			assertThat(hash).startsWith("$2").doesNotContain(s.senha());
			assertThat(jdbc.queryForObject("select count(*) from refresh_token where token_hash = ?", Integer.class,
					s.refreshToken())).isZero();
			assertThat(jdbc.queryForObject("select count(*) from refresh_token where token_hash = ?", Integer.class,
					RefreshTokenService.hash(s.refreshToken()))).isEqualTo(1);
		}

		@Test
		void emailRepetidoMesmoComMaiusculasDa409() throws Exception {
			Sessao s = novaConta("Ana");
			postar("/api/auth/cadastro", json("nome", "Outra", "email", s.email().toUpperCase(), "senha", "outra-senha-1"))
					.andExpect(status().isConflict())
					.andExpect(jsonPath("$.codigo").value("email_em_uso"));
		}

		@ParameterizedTest(name = "{3}")
		@CsvSource(delimiter = '|', value = {
				"Ana | ana@exemplo.com | curta   | senha com menos de 8 caracteres",
				"Ana | nao-e-email     | senha-boa-123 | e-mail inválido",
				"''  | ana@exemplo.com | senha-boa-123 | nome vazio",
		})
		void validaOsCampos(String nome, String email, String senha, String caso) throws Exception {
			postar("/api/auth/cadastro", json("nome", nome, "email", email, "senha", senha))
					.andExpect(status().isBadRequest())
					.andExpect(jsonPath("$.codigo").value("dados_invalidos"));
		}

		@Test
		void senhaAcimaDe72BytesERecusada() throws Exception {
			// 40 caracteres, mas 80 bytes em UTF-8: o BCrypt só considera 72.
			postar("/api/auth/cadastro", json("nome", "Ana", "email", "bytes@exemplo.com", "senha", "ç".repeat(40)))
					.andExpect(status().isBadRequest())
					.andExpect(jsonPath("$.codigo").value("dados_invalidos"));
		}

		@Test
		void nomeGrandeDemais() throws Exception {
			postar("/api/auth/cadastro", json("nome", "a".repeat(101), "email", "grande@exemplo.com", "senha", "senha-boa-123"))
					.andExpect(status().isBadRequest())
					.andExpect(jsonPath("$.mensagem").value("nome: até 100 caracteres"));
		}
	}

	@Nested
	class Login {

		@Test
		void entraComEmailEmQualquerCaixa() throws Exception {
			Sessao s = novaConta("Bia");
			postar("/api/auth/login", json("email", s.email().toUpperCase(), "senha", s.senha()))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.token").isNotEmpty())
					.andExpect(jsonPath("$.refreshToken").isNotEmpty())
					.andExpect(jsonPath("$.usuario.id").value(s.id().toString()));
		}

		@Test
		void senhaErradaEEmailInexistenteDaoAMesmaResposta() throws Exception {
			Sessao s = novaConta("Bia");
			String senhaErrada = postar("/api/auth/login", json("email", s.email(), "senha", "senha-errada"))
					.andExpect(status().isUnauthorized())
					.andExpect(jsonPath("$.codigo").value("credenciais_invalidas"))
					.andReturn().getResponse().getContentAsString();
			String semConta = postar("/api/auth/login", json("email", "ninguem@exemplo.com", "senha", "qualquer-uma"))
					.andExpect(status().isUnauthorized())
					.andReturn().getResponse().getContentAsString();
			assertThat(semConta).isEqualTo(senhaErrada);
		}

		@Test
		void tokenVencidoNoCabecalhoNaoAtrapalhaOLogin() throws Exception {
			Sessao s = novaConta("Bia");
			mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
							.header("Authorization", "Bearer token.vencido.qualquer")
							.content(json("email", s.email(), "senha", s.senha())))
					.andExpect(status().isOk());
		}
	}

	@Nested
	class RenovarESair {

		private String renovar(String refresh) throws Exception {
			return postar("/api/auth/renovar", json("refreshToken", refresh))
					.andExpect(status().isOk())
					.andReturn().getResponse().getContentAsString();
		}

		@Test
		void renovarDevolveUmParNovoQueFunciona() throws Exception {
			Sessao s = novaConta("Caio");
			String corpo = renovar(s.refreshToken());
			String novoToken = JsonPath.read(corpo, "$.token");
			String novoRefresh = JsonPath.read(corpo, "$.refreshToken");
			assertThat(novoRefresh).isNotEqualTo(s.refreshToken());
			mvc.perform(get("/api/eu").header("Authorization", "Bearer " + novoToken))
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.id").value(s.id().toString()));
		}

		@Test
		void refreshReutilizadoRevogaAFamiliaInteira() throws Exception {
			Sessao s = novaConta("Caio");
			String novoRefresh = JsonPath.read(renovar(s.refreshToken()), "$.refreshToken");

			// Alguém reapresenta o token antigo (já trocado): recusado...
			postar("/api/auth/renovar", json("refreshToken", s.refreshToken()))
					.andExpect(status().isUnauthorized())
					.andExpect(jsonPath("$.codigo").value("sessao_invalida"));
			// ...e o token novo, que estava valendo, também deixa de valer.
			postar("/api/auth/renovar", json("refreshToken", novoRefresh))
					.andExpect(status().isUnauthorized())
					.andExpect(jsonPath("$.codigo").value("sessao_invalida"));
		}

		@Test
		void reusoNumaSessaoNaoDerrubaAsOutrasSessoesDaMesmaConta() throws Exception {
			Sessao s = novaConta("Caio");
			String outroAparelho = JsonPath.read(
					postar("/api/auth/login", json("email", s.email(), "senha", s.senha()))
							.andReturn().getResponse().getContentAsString(), "$.refreshToken");
			renovar(s.refreshToken());
			postar("/api/auth/renovar", json("refreshToken", s.refreshToken())).andExpect(status().isUnauthorized());
			renovar(outroAparelho);
		}

		@Test
		void refreshVencidoNaoServe() throws Exception {
			Sessao s = novaConta("Caio");
			jdbc.update("update refresh_token set expira_em = now() - interval '1 minute' where token_hash = ?",
					RefreshTokenService.hash(s.refreshToken()));
			postar("/api/auth/renovar", json("refreshToken", s.refreshToken()))
					.andExpect(status().isUnauthorized())
					.andExpect(jsonPath("$.codigo").value("sessao_invalida"));
		}

		@Test
		void refreshInventadoNaoServe() throws Exception {
			postar("/api/auth/renovar", json("refreshToken", "inventado"))
					.andExpect(status().isUnauthorized())
					.andExpect(jsonPath("$.codigo").value("sessao_invalida"));
		}

		@Test
		void sairRevogaORefreshESairDeNovoNaoEErro() throws Exception {
			Sessao s = novaConta("Caio");
			postar("/api/auth/sair", json("refreshToken", s.refreshToken())).andExpect(status().isNoContent());
			postar("/api/auth/renovar", json("refreshToken", s.refreshToken())).andExpect(status().isUnauthorized());
			postar("/api/auth/sair", json("refreshToken", s.refreshToken())).andExpect(status().isNoContent());
			postar("/api/auth/sair", json("refreshToken", "desconhecido")).andExpect(status().isNoContent());
		}

		@Test
		void renovarSemCorpoValido() throws Exception {
			postar("/api/auth/renovar", "{}")
					.andExpect(status().isBadRequest())
					.andExpect(jsonPath("$.codigo").value("dados_invalidos"));
		}
	}

	@Test
	void rotasDeAuthSoAceitamPost() throws Exception {
		mvc.perform(get("/api/auth/login")).andExpect(status().isUnauthorized())
				.andExpect(header().string("WWW-Authenticate", "Bearer"));
	}
}
