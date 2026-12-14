package br.com.cifrafole;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import java.util.concurrent.atomic.AtomicInteger;

import com.jayway.jsonpath.JsonPath;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

/**
 * Base dos testes de integração: a aplicação inteira, com PostgreSQL no Testcontainers
 * e as migrações do Flyway aplicadas. O contexto (e o container) é reaproveitado entre classes.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestcontainersConfiguration.class)
public abstract class IntegrationTest {

	private static final AtomicInteger SEQ = new AtomicInteger();

	@Autowired
	protected MockMvc mvc;

	/** Conta criada pelo cadastro de verdade, com os tokens devolvidos. */
	public record Sessao(UUID id, String email, String senha, String token, String refreshToken) {
		public String bearer() {
			return "Bearer " + token;
		}
	}

	/** Cria uma conta nova (e-mail único por teste) pelo endpoint de cadastro. */
	protected Sessao novaConta(String nome) throws Exception {
		String email = "pessoa" + SEQ.incrementAndGet() + "-" + UUID.randomUUID() + "@exemplo.com";
		String senha = "senha-boa-123";
		String corpo = mvc.perform(post("/api/auth/cadastro")
						.contentType(MediaType.APPLICATION_JSON)
						.content(json("nome", nome, "email", email, "senha", senha)))
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		return new Sessao(UUID.fromString(JsonPath.read(corpo, "$.usuario.id")), email, senha,
				JsonPath.read(corpo, "$.token"), JsonPath.read(corpo, "$.refreshToken"));
	}

	/** JSON simples a partir de pares chave/valor de texto (escapa aspas, barras e quebras de linha). */
	protected static String json(String... chavesEValores) {
		StringBuilder sb = new StringBuilder("{");
		for (int i = 0; i < chavesEValores.length; i += 2) {
			if (i > 0) sb.append(',');
			sb.append('"').append(chavesEValores[i]).append("\":");
			String v = chavesEValores[i + 1];
			sb.append(v == null ? "null" : '"' + v.replace("\\", "\\\\").replace("\"", "\\\"")
					.replace("\n", "\\n").replace("\r", "\\r").replace("\t", "\\t") + '"');
		}
		return sb.append('}').toString();
	}
}
