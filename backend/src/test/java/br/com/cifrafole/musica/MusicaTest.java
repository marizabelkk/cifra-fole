package br.com.cifrafole.musica;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.UUID;

import br.com.cifrafole.DadosTest;
import com.jayway.jsonpath.JsonPath;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;

/** Músicas: criar, listar, buscar, alterar parcialmente, apagar e validar. */
class MusicaTest extends DadosTest {

	private static final String CIFRA = "[Intro]\nC   G/B   Am7\nSanfona na varanda, ♯ e ♭ como vieram";

	@Test
	void criaComOsMesmosCamposDoFrontEBuscaDeNovo() throws Exception {
		Sessao s = novaConta("Ana");
		String corpo = postComo(s, "/api/musicas", json("titulo", "  Sanfona na Varanda ", "artista", "Ana",
				"estilo", "Forró", "tom", "C", "texto", CIFRA, "youtubeId", "dQw4w9WgXcQ"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.titulo").value("Sanfona na Varanda"))
				.andExpect(jsonPath("$.texto").value(CIFRA))
				.andExpect(jsonPath("$.youtubeId").value("dQw4w9WgXcQ"))
				.andExpect(jsonPath("$.favorita").value(false))
				.andExpect(jsonPath("$.transposicao").value(0))
				.andExpect(jsonPath("$.abertaEm").doesNotExist())
				.andExpect(jsonPath("$.usuarioId").doesNotExist())
				.andReturn().getResponse().getContentAsString();
		String id = JsonPath.read(corpo, "$.id");
		assertThat((String) JsonPath.read(corpo, "$.criadoEm")).isEqualTo(JsonPath.read(corpo, "$.atualizadoEm"));

		getComo(s, "/api/musicas/" + id)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.titulo").value("Sanfona na Varanda"))
				.andExpect(jsonPath("$.artista").value("Ana"))
				.andExpect(jsonPath("$.estilo").value("Forró"))
				.andExpect(jsonPath("$.tom").value("C"))
				.andExpect(jsonPath("$.texto").value(CIFRA));
	}

	@Test
	void campoOpcionalFaltandoViraTextoVazio() throws Exception {
		Sessao s = novaConta("Ana");
		postComo(s, "/api/musicas", json("titulo", "Só título", "texto", "C"))
				.andExpect(status().isCreated())
				.andExpect(jsonPath("$.artista").value(""))
				.andExpect(jsonPath("$.estilo").value(""))
				.andExpect(jsonPath("$.tom").value(""))
				.andExpect(jsonPath("$.youtubeId").doesNotExist());
	}

	@Test
	void listaDaMaisRecenteParaAMaisAntigaComBuscaSemAcentoEFiltroDeEstilo() throws Exception {
		Sessao s = novaConta("Ana");
		UUID primeira = novaMusica(s, "São João na Roça");
		UUID segunda = novaMusica(s, "Asa Branca");
		postComo(s, "/api/musicas", json("titulo", "Hino", "estilo", "Louvor", "texto", "C"))
				.andExpect(status().isCreated());
		// Abrir a primeira a coloca no topo.
		putComo(s, "/api/musicas/" + primeira, "{\"abertaEm\":\"2099-01-01T00:00:00Z\"}").andExpect(status().isOk());

		String lista = getComo(s, "/api/musicas").andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
		List<String> titulos = JsonPath.read(lista, "$[*].titulo");
		assertThat(titulos).containsExactly("São João na Roça", "Hino", "Asa Branca");

		getComo(s, "/api/musicas?busca=SAO joao")
				.andExpect(jsonPath("$.length()").value(1))
				.andExpect(jsonPath("$[0].id").value(primeira.toString()));
		getComo(s, "/api/musicas?busca=teste") // procura também no artista
				.andExpect(jsonPath("$.length()").value(2));
		getComo(s, "/api/musicas?estilo=forró")
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[1].id").value(segunda.toString()));
	}

	@Nested
	class Alterar {

		@Test
		void soMudaOQueVeioEFavoritaNaoContaComoEdicao() throws Exception {
			Sessao s = novaConta("Ana");
			String criada = postComo(s, "/api/musicas", json("titulo", "Xote", "artista", "Ana", "texto", "C",
					"youtubeId", "dQw4w9WgXcQ"))
					.andReturn().getResponse().getContentAsString();
			String id = JsonPath.read(criada, "$.id");
			String editadaEm = JsonPath.read(criada, "$.atualizadoEm");

			putComo(s, "/api/musicas/" + id, "{\"favorita\":true,\"transposicao\":-5,\"abertaEm\":\"2026-12-01T10:00:00Z\"}")
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.favorita").value(true))
					.andExpect(jsonPath("$.transposicao").value(-5))
					.andExpect(jsonPath("$.abertaEm").value("2026-12-01T10:00:00Z"))
					.andExpect(jsonPath("$.titulo").value("Xote"))
					.andExpect(jsonPath("$.artista").value("Ana"))
					.andExpect(jsonPath("$.youtubeId").value("dQw4w9WgXcQ"))
					.andExpect(jsonPath("$.atualizadoEm").value(editadaEm));

			Thread.sleep(5);
			String depois = putComo(s, "/api/musicas/" + id, "{\"titulo\":\"Xote novo\",\"youtubeId\":null}")
					.andExpect(status().isOk())
					.andExpect(jsonPath("$.titulo").value("Xote novo"))
					.andExpect(jsonPath("$.youtubeId").doesNotExist())
					.andExpect(jsonPath("$.favorita").value(true))
					.andReturn().getResponse().getContentAsString();
			assertThat((String) JsonPath.read(depois, "$.atualizadoEm")).isNotEqualTo(editadaEm);

			getComo(s, "/api/musicas/" + id)
					.andExpect(jsonPath("$.titulo").value("Xote novo"))
					.andExpect(jsonPath("$.youtubeId").doesNotExist());
		}

		@Test
		void tituloVazioTextoNuloOuFavoritaNulaDao400() throws Exception {
			Sessao s = novaConta("Ana");
			UUID id = novaMusica(s, "Baião");
			putComo(s, "/api/musicas/" + id, "{\"titulo\":\"   \"}")
					.andExpect(status().isBadRequest())
					.andExpect(jsonPath("$.codigo").value("dados_invalidos"))
					.andExpect(jsonPath("$.mensagem").value("titulo: é obrigatório"));
			putComo(s, "/api/musicas/" + id, "{\"texto\":null}")
					.andExpect(status().isBadRequest())
					.andExpect(jsonPath("$.mensagem").value("texto: é obrigatório"));
			putComo(s, "/api/musicas/" + id, "{\"favorita\":null}").andExpect(status().isBadRequest());
			putComo(s, "/api/musicas/" + id, "{\"transposicao\":12}").andExpect(status().isBadRequest());
			getComo(s, "/api/musicas/" + id).andExpect(jsonPath("$.titulo").value("Baião"));
		}
	}

	@Nested
	class Validacao {

		@Test
		void tituloObrigatorio() throws Exception {
			Sessao s = novaConta("Ana");
			postComo(s, "/api/musicas", json("titulo", " ", "texto", "C"))
					.andExpect(status().isBadRequest())
					.andExpect(jsonPath("$.codigo").value("dados_invalidos"))
					.andExpect(jsonPath("$.mensagem").value("titulo: é obrigatório"));
			postComo(s, "/api/musicas", json("titulo", "Sem texto"))
					.andExpect(status().isBadRequest())
					.andExpect(jsonPath("$.mensagem").value("texto: é obrigatório"));
		}

		@Test
		void textoAte50KbEmBytesUtf8() throws Exception {
			Sessao s = novaConta("Ana");
			// "é" ocupa 2 bytes: 25.600 vezes = 51.200 bytes, exatamente o limite.
			String noLimite = "é".repeat(25_600);
			postComo(s, "/api/musicas", json("titulo", "Grande", "texto", noLimite)).andExpect(status().isCreated());
			postComo(s, "/api/musicas", json("titulo", "Grande demais", "texto", noLimite + "a"))
					.andExpect(status().isBadRequest())
					.andExpect(jsonPath("$.mensagem").value("texto: até 50 KB"));
		}

		@Test
		void outrosLimites() throws Exception {
			Sessao s = novaConta("Ana");
			postComo(s, "/api/musicas", json("titulo", "x".repeat(201), "texto", "C")).andExpect(status().isBadRequest());
			postComo(s, "/api/musicas", json("titulo", "a", "artista", "x".repeat(201), "texto", "C")).andExpect(status().isBadRequest());
			postComo(s, "/api/musicas", json("titulo", "a", "estilo", "x".repeat(51), "texto", "C")).andExpect(status().isBadRequest());
			postComo(s, "/api/musicas", json("titulo", "a", "tom", "C#m7b5/G#", "texto", "C")).andExpect(status().isBadRequest());
			postComo(s, "/api/musicas", json("titulo", "a", "texto", "C", "youtubeId", "https://youtu.be/dQw4w9WgXcQ"))
					.andExpect(status().isBadRequest())
					.andExpect(jsonPath("$.mensagem").value("youtubeId: ID de vídeo do YouTube inválido"));
			postComo(s, "/api/musicas", "{\"titulo\":\"a\",\"texto\":\"C\",\"transposicao\":-12}").andExpect(status().isBadRequest());
			postComo(s, "/api/musicas", "{\"titulo\":\"a\",\"texto\":\"C\",\"transposicao\":11}").andExpect(status().isCreated());
		}

		@Test
		void corpoAcimaDe512KbDa413() throws Exception {
			Sessao s = novaConta("Ana");
			postComo(s, "/api/musicas", json("titulo", "Enorme", "texto", "a".repeat(600 * 1024)))
					.andExpect(status().isContentTooLarge())
					.andExpect(jsonPath("$.codigo").value("corpo_grande_demais"));
		}

		@Test
		void idQueNaoEUuidDa400() throws Exception {
			Sessao s = novaConta("Ana");
			getComo(s, "/api/musicas/nao-e-uuid")
					.andExpect(status().isBadRequest())
					.andExpect(jsonPath("$.codigo").value("parametro_invalido"));
		}
	}

	@Test
	void apagarTiraAMusica() throws Exception {
		Sessao s = novaConta("Ana");
		UUID id = novaMusica(s, "Para apagar");
		deleteComo(s, "/api/musicas/" + id).andExpect(status().isNoContent());
		getComo(s, "/api/musicas/" + id)
				.andExpect(status().isNotFound())
				.andExpect(jsonPath("$.codigo").value("nao_encontrado"));
		deleteComo(s, "/api/musicas/" + id).andExpect(status().isNotFound());
	}

	@Test
	void semTokenDa401() throws Exception {
		mvc.perform(get("/api/musicas")).andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.codigo").value("nao_autenticado"));
		mvc.perform(post("/api/musicas").contentType(MediaType.APPLICATION_JSON).content(json("titulo", "a", "texto", "C")))
				.andExpect(status().isUnauthorized());
	}
}
