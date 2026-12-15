package br.com.cifrafole;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.test.context.support.WithMockUser;

/** Etapa 1: o app sobe, o banco é migrado, o health responde e o resto fica fechado. */
class InfraTest extends IntegrationTest {

	@Autowired
	JdbcTemplate jdbc;

	@Test
	void healthCheckPublicoRespondeUp() throws Exception {
		mvc.perform(get("/actuator/health"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("UP"))
				// Sem detalhes do banco ou do disco para quem está de fora.
				.andExpect(jsonPath("$.components").doesNotExist());
	}

	/** É o que o front consulta para saber se o servidor gratuito já acordou. */
	@Test
	void livenessEPublicoEOFrontConsegueLer() throws Exception {
		mvc.perform(get("/actuator/health/liveness").header("Origin", "http://localhost:5173"))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.status").value("UP"))
				.andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"));
	}

	/** A mensagem do erro vai para o log: não pode levar os dados da linha. */
	@Test
	void erroDoBancoNaoTrazOsDadosDaLinha() {
		String sql = "insert into usuario (id, nome, email, senha_hash) values (gen_random_uuid(), 'Ana', ?, 'x')";
		jdbc.update(sql, "segredo@exemplo.com");
		assertThatThrownBy(() -> jdbc.update(sql, "segredo@exemplo.com"))
				.isInstanceOf(DuplicateKeyException.class)
				.hasMessageNotContaining("segredo@exemplo.com");
	}

	@Test
	void flywayCriaATabelaDeUsuarios() {
		Integer versao = jdbc.queryForObject(
				"select count(*) from flyway_schema_history where version = '1' and success", Integer.class);
		assertThat(versao).isEqualTo(1);
		Integer tabela = jdbc.queryForObject(
				"select count(*) from information_schema.tables where table_name = 'usuario'", Integer.class);
		assertThat(tabela).isEqualTo(1);
	}

	@Test
	void rotaDaApiSemTokenDevolve401NoFormatoPadrao() throws Exception {
		mvc.perform(get("/api/musicas"))
				.andExpect(status().isUnauthorized())
				.andExpect(content().contentTypeCompatibleWith("application/json"))
				.andExpect(jsonPath("$.codigo").value("nao_autenticado"))
				.andExpect(jsonPath("$.mensagem").isNotEmpty());
	}

	@Test
	void outrosEndpointsDoActuatorNaoSaoPublicos() throws Exception {
		mvc.perform(get("/actuator/env")).andExpect(status().isUnauthorized());
	}

	@Test
	@WithMockUser
	void outrosEndpointsDoActuatorNaoExistemNemComLogin() throws Exception {
		mvc.perform(get("/actuator/env"))
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.codigo").value("nao_encontrado"));
	}

	@Test
	void corsLiberaODominioDoFront() throws Exception {
		mvc.perform(options("/api/musicas")
						.header("Origin", "http://localhost:5173")
						.header("Access-Control-Request-Method", "POST")
						.header("Access-Control-Request-Headers", "authorization,content-type"))
				.andExpect(status().isOk())
				.andExpect(header().string("Access-Control-Allow-Origin", "http://localhost:5173"));
	}

	@Test
	void corsRecusaOutroDominio() throws Exception {
		mvc.perform(options("/api/musicas")
						.header("Origin", "https://outro-site.example")
						.header("Access-Control-Request-Method", "GET"))
				.andExpect(status().isForbidden())
				.andExpect(header().doesNotExist("Access-Control-Allow-Origin"));
	}
}
