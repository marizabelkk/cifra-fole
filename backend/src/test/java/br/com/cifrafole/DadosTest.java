package br.com.cifrafole;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import com.jayway.jsonpath.JsonPath;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.ResultActions;

/** Base dos testes de músicas e repertórios: requisições já com o token da sessão. */
public abstract class DadosTest extends IntegrationTest {

	protected ResultActions getComo(Sessao s, String caminho) throws Exception {
		return mvc.perform(get(caminho).header("Authorization", s.bearer()));
	}

	protected ResultActions postComo(Sessao s, String caminho, String corpo) throws Exception {
		return mvc.perform(post(caminho).header("Authorization", s.bearer())
				.contentType(MediaType.APPLICATION_JSON).content(corpo));
	}

	protected ResultActions putComo(Sessao s, String caminho, String corpo) throws Exception {
		return mvc.perform(put(caminho).header("Authorization", s.bearer())
				.contentType(MediaType.APPLICATION_JSON).content(corpo));
	}

	protected ResultActions deleteComo(Sessao s, String caminho) throws Exception {
		return mvc.perform(delete(caminho).header("Authorization", s.bearer()));
	}

	/** PUT com o símbolo do acorde como parâmetro (escapa "#" e "/" do jeito certo). */
	protected ResultActions putSimbolo(Sessao s, String caminho, String simbolo, String corpo) throws Exception {
		return mvc.perform(put(caminho).param("simbolo", simbolo).header("Authorization", s.bearer())
				.contentType(MediaType.APPLICATION_JSON).content(corpo));
	}

	/** Cria uma música com o título dado e devolve o id. */
	protected UUID novaMusica(Sessao s, String titulo) throws Exception {
		String corpo = postComo(s, "/api/musicas", json("titulo", titulo, "artista", "Teste", "estilo", "Forró",
				"tom", "C", "texto", "C   G\nla la la"))
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		return UUID.fromString(JsonPath.read(corpo, "$.id"));
	}

	/** Cria um repertório com as músicas na ordem dada e devolve o id. */
	protected UUID novoRepertorio(Sessao s, String nome, UUID... musicas) throws Exception {
		String corpo = postComo(s, "/api/repertorios", repertorio(nome, musicas))
				.andExpect(status().isCreated())
				.andReturn().getResponse().getContentAsString();
		return UUID.fromString(JsonPath.read(corpo, "$.id"));
	}

	/** JSON de um repertório, sem tom nos itens. */
	protected static String repertorio(String nome, UUID... musicas) {
		StringBuilder sb = new StringBuilder("{\"nome\":\"").append(nome).append("\",\"musicas\":[");
		for (int i = 0; i < musicas.length; i++) {
			if (i > 0) sb.append(',');
			sb.append("{\"musicaId\":\"").append(musicas[i]).append("\"}");
		}
		return sb.append("]}").toString();
	}
}
