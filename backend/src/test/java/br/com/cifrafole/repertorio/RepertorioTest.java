package br.com.cifrafole.repertorio;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.UUID;

import br.com.cifrafole.DadosTest;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

/** Repertórios: listas ordenadas de músicas, com tom por item. */
class RepertorioTest extends DadosTest {

	@Autowired
	JdbcTemplate jdbc;

	@Test
	void criaNaOrdemComTomPorItemEAMesmaMusicaDuasVezes() throws Exception {
		Sessao s = novaConta("Ana");
		UUID a = novaMusica(s, "A");
		UUID b = novaMusica(s, "B");
		String corpo = postComo(s, "/api/repertorios", """
				{"nome": "  Festa junina ", "musicas": [
				  {"musicaId": "%s", "tom": "D"},
				  {"musicaId": "%s"},
				  {"musicaId": "%s", "tom": " "}
				]}""".formatted(b, a, b))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.nome").value("Festa junina"))
				.andExpect(jsonPath("$.musicas.length()").value(3))
				.andExpect(jsonPath("$.musicas[0].musicaId").value(b.toString()))
				.andExpect(jsonPath("$.musicas[0].tom").value("D"))
				.andExpect(jsonPath("$.musicas[1].musicaId").value(a.toString()))
				.andExpect(jsonPath("$.musicas[1].tom").doesNotExist())
				.andExpect(jsonPath("$.musicas[2].tom").doesNotExist())
				.andReturn().getResponse().getContentAsString();
		String id = JsonPath.read(corpo, "$.id");

		getComo(s, "/api/repertorios/" + id)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.musicas[*].musicaId").value(org.hamcrest.Matchers.contains(
						b.toString(), a.toString(), b.toString())));
	}

	@Test
	void semMusicasNoPostCriaVazio() throws Exception {
		Sessao s = novaConta("Ana");
		postComo(s, "/api/repertorios", json("nome", "Vazio"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.musicas.length()").value(0));
	}

	@Test
	void putTrocaONomeEAListaInteira() throws Exception {
		Sessao s = novaConta("Ana");
		UUID a = novaMusica(s, "A");
		UUID b = novaMusica(s, "B");
		UUID c = novaMusica(s, "C");
		UUID rep = novoRepertorio(s, "Show", a, b, c);

		putComo(s, "/api/repertorios/" + rep, repertorio("Show de sábado", c, a))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.nome").value("Show de sábado"))
				.andExpect(jsonPath("$.musicas[*].musicaId").value(org.hamcrest.Matchers.contains(c.toString(), a.toString())));
		getComo(s, "/api/repertorios/" + rep)
				.andExpect(jsonPath("$.nome").value("Show de sábado"))
				.andExpect(jsonPath("$.musicas[*].musicaId").value(org.hamcrest.Matchers.contains(c.toString(), a.toString())));

		// No PUT a lista é obrigatória: trocar só o nome não pode apagar as músicas.
		putComo(s, "/api/repertorios/" + rep, json("nome", "Outro nome"))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.mensagem").value("musicas: é obrigatório"));
		getComo(s, "/api/repertorios/" + rep).andExpect(jsonPath("$.musicas.length()").value(2));

		putComo(s, "/api/repertorios/" + rep, repertorio("Sem músicas")).andExpect(status().isOk());
		getComo(s, "/api/repertorios/" + rep).andExpect(jsonPath("$.musicas.length()").value(0));
	}

	@Test
	void apagarAMusicaTiraDosRepertoriosEMantemAOrdem() throws Exception {
		Sessao s = novaConta("Ana");
		UUID a = novaMusica(s, "A");
		UUID b = novaMusica(s, "B");
		UUID c = novaMusica(s, "C");
		UUID rep = novoRepertorio(s, "Show", a, b, c, b);

		deleteComo(s, "/api/musicas/" + b).andExpect(status().isNoContent());
		getComo(s, "/api/repertorios/" + rep)
				.andExpect(jsonPath("$.musicas[*].musicaId").value(org.hamcrest.Matchers.contains(a.toString(), c.toString())));
		// E o repertório continua editável depois dos buracos nas posições.
		putComo(s, "/api/repertorios/" + rep, repertorio("Show", c, a)).andExpect(status().isOk());
	}

	@Test
	void listaPorNomeEApagar() throws Exception {
		Sessao s = novaConta("Ana");
		UUID a = novaMusica(s, "A");
		UUID zeta = novoRepertorio(s, "Zabumba", a);
		novoRepertorio(s, "Arraiá");
		String lista = getComo(s, "/api/repertorios").andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		List<String> nomes = JsonPath.read(lista, "$[*].nome");
		assertThat(nomes).containsExactly("Arraiá", "Zabumba");
		assertThat((List<?>) JsonPath.read(lista, "$[1].musicas")).hasSize(1);

		deleteComo(s, "/api/repertorios/" + zeta).andExpect(status().isNoContent());
		getComo(s, "/api/repertorios/" + zeta).andExpect(status().isNotFound());
		assertThat(jdbc.queryForObject("select count(*) from repertorio_musica where repertorio_id = ?", Integer.class, zeta)).isZero();
		// A música continua existindo.
		getComo(s, "/api/musicas/" + a).andExpect(status().isOk());
	}

	@Test
	void validacao() throws Exception {
		Sessao s = novaConta("Ana");
		UUID a = novaMusica(s, "A");
		postComo(s, "/api/repertorios", json("nome", "  ")).andExpect(status().isBadRequest());
		postComo(s, "/api/repertorios", json("nome", "x".repeat(101))).andExpect(status().isBadRequest());
		postComo(s, "/api/repertorios", "{\"nome\":\"a\",\"musicas\":[{\"musicaId\":\"%s\",\"tom\":\"C#m7b5/G#\"}]}".formatted(a))
				.andExpect(status().isBadRequest());
		postComo(s, "/api/repertorios", "{\"nome\":\"a\",\"musicas\":[{\"tom\":\"C\"}]}")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.mensagem").value("musicas[0].musicaId: é obrigatório"));
		postComo(s, "/api/repertorios", repertorio("Inexistente", UUID.randomUUID()))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.codigo").value("dados_invalidos"));

		UUID[] muitas = new UUID[501];
		java.util.Arrays.fill(muitas, a);
		postComo(s, "/api/repertorios", repertorio("Longo", muitas)).andExpect(status().isBadRequest());
		UUID[] limite = new UUID[500];
		java.util.Arrays.fill(limite, a);
		postComo(s, "/api/repertorios", repertorio("No limite", limite))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.musicas.length()").value(500));
	}
}
