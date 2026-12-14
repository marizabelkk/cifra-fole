package br.com.cifrafole;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.UUID;

import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/**
 * Isolamento entre usuários: B não lê, não altera e não apaga nada de A, nem usa as
 * músicas de A nos próprios repertórios. A resposta é a mesma de algo que não existe
 * (404 / 400), para não confirmar que o id é de alguém.
 */
class IsolamentoTest extends DadosTest {

	Sessao ana;
	Sessao bia;
	UUID musicaDaAna;
	UUID repertorioDaAna;

	@BeforeEach
	void prepara() throws Exception {
		ana = novaConta("Ana");
		bia = novaConta("Bia");
		musicaDaAna = novaMusica(ana, "Música da Ana");
		repertorioDaAna = novoRepertorio(ana, "Repertório da Ana", musicaDaAna);
	}

	private String corpo(org.springframework.test.web.servlet.ResultActions r) throws Exception {
		return r.andReturn().getResponse().getContentAsString();
	}

	@Test
	void listasDeBNaoMostramNadaDeA() throws Exception {
		UUID daBia = novaMusica(bia, "Música da Bia");
		List<String> ids = JsonPath.read(corpo(getComo(bia, "/api/musicas")), "$[*].id");
		assertThat(ids).containsExactly(daBia.toString());
		getComo(bia, "/api/musicas?busca=Ana").andExpect(jsonPath("$.length()").value(0));
		getComo(bia, "/api/repertorios").andExpect(jsonPath("$.length()").value(0));
	}

	@Test
	void bNaoLeAMusicaDeAERespondeIgualAUmaQueNaoExiste() throws Exception {
		String deOutro = corpo(getComo(bia, "/api/musicas/" + musicaDaAna).andExpect(status().isNotFound()));
		String inexistente = corpo(getComo(bia, "/api/musicas/" + UUID.randomUUID()).andExpect(status().isNotFound()));
		assertThat(deOutro).isEqualTo(inexistente).contains("nao_encontrado");
	}

	@Test
	void bNaoAlteraNemApagaAMusicaDeA() throws Exception {
		putComo(bia, "/api/musicas/" + musicaDaAna, "{\"titulo\":\"Invadida\",\"favorita\":true}")
				.andExpect(status().isNotFound());
		deleteComo(bia, "/api/musicas/" + musicaDaAna).andExpect(status().isNotFound());
		getComo(ana, "/api/musicas/" + musicaDaAna)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.titulo").value("Música da Ana"))
				.andExpect(jsonPath("$.favorita").value(false));
	}

	@Test
	void bNaoLeNaoAlteraNemApagaORepertorioDeA() throws Exception {
		String deOutro = corpo(getComo(bia, "/api/repertorios/" + repertorioDaAna).andExpect(status().isNotFound()));
		String inexistente = corpo(getComo(bia, "/api/repertorios/" + UUID.randomUUID()).andExpect(status().isNotFound()));
		assertThat(deOutro).isEqualTo(inexistente);

		putComo(bia, "/api/repertorios/" + repertorioDaAna, repertorio("Invadido")).andExpect(status().isNotFound());
		deleteComo(bia, "/api/repertorios/" + repertorioDaAna).andExpect(status().isNotFound());
		getComo(ana, "/api/repertorios/" + repertorioDaAna)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.nome").value("Repertório da Ana"))
				.andExpect(jsonPath("$.musicas[0].musicaId").value(musicaDaAna.toString()));
	}

	@Test
	void bNaoPoeAMusicaDeANosProprios() throws Exception {
		UUID daBia = novaMusica(bia, "Música da Bia");
		String deOutro = corpo(postComo(bia, "/api/repertorios", repertorio("Meu", daBia, musicaDaAna))
				.andExpect(status().isBadRequest()));
		String inexistente = corpo(postComo(bia, "/api/repertorios", repertorio("Meu", daBia, UUID.randomUUID()))
				.andExpect(status().isBadRequest()));
		assertThat(deOutro).isEqualTo(inexistente).contains("dados_invalidos");

		UUID repDaBia = novoRepertorio(bia, "Meu", daBia);
		putComo(bia, "/api/repertorios/" + repDaBia, repertorio("Meu", musicaDaAna)).andExpect(status().isBadRequest());
		getComo(bia, "/api/repertorios/" + repDaBia)
				.andExpect(jsonPath("$.musicas[0].musicaId").value(daBia.toString()));
	}

	@Test
	void bApagarAPropriaMusicaNaoMexeNosRepertoriosDeA() throws Exception {
		UUID daBia = novaMusica(bia, "Música da Bia");
		deleteComo(bia, "/api/musicas/" + daBia).andExpect(status().isNoContent());
		getComo(ana, "/api/repertorios/" + repertorioDaAna).andExpect(jsonPath("$.musicas.length()").value(1));
	}
}
