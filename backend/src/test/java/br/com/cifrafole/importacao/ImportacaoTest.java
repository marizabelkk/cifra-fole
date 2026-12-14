package br.com.cifrafole.importacao;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.ArrayList;
import java.util.List;
import java.util.stream.IntStream;

import br.com.cifrafole.DadosTest;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

/** POST /api/importar: lotes de até 50 músicas, sem duplicar quando repetidos. */
class ImportacaoTest extends DadosTest {

	@Autowired
	JdbcTemplate jdbc;

	/** Uma música no formato do localStorage (Song do front, com o id local). */
	private static String musica(String idLocal, String titulo, String texto) {
		return """
				{"id": "%s", "titulo": "%s", "artista": "Ana", "estilo": "Forró", "tom": "G",
				 "texto": "%s", "favorita": true, "transposicao": -2, "youtubeId": null,
				 "criadoEm": "2026-03-01T10:00:00Z", "atualizadoEm": "2026-03-02T10:00:00Z",
				 "abertaEm": "2026-03-03T10:00:00Z"}""".formatted(idLocal, titulo, texto);
	}

	private static String lote(List<String> musicas) {
		return "{\"musicas\": [" + String.join(",", musicas) + "]}";
	}

	private static List<String> musicas(int de, int ate, String texto) {
		return IntStream.rangeClosed(de, ate).mapToObj(i -> musica("local-" + i, "Música " + i, texto)).toList();
	}

	private int quantasMusicas(Sessao s) {
		return jdbc.queryForObject("select count(*) from musica where usuario_id = ?", Integer.class, s.id());
	}

	@Test
	void primeiroLoteLevaTudoEGuardaOsCamposDoLocalStorage() throws Exception {
		Sessao s = novaConta("Ana");
		postComo(s, "/api/importar", """
				{"musicas": [%s, %s],
				 "correcoes": [
				   {"instrumento": "sanfona", "simbolo": "Am7", "atualizadaEm": "2026-05-01T10:00:00Z",
				    "baixos": [{"row": "baixo", "note": "A"}], "teclas": [57, 60, 64]},
				   {"instrumento": "violao", "simbolo": "C", "atualizadaEm": "2026-05-02T10:00:00Z",
				    "cordas": [-1, 3, 2, 0, 1, 0], "casaInicial": 1, "pestana": null}],
				 "acordesSabidos": ["Am7", "C", "Am7"],
				 "configuracao": {"instrumento": "violao", "baixos": 80, "tema": "dark", "tamanhoLetra": 19,
				                  "acompanhar": false, "velocidade": 3}}"""
				.formatted(musica("local-1", "Asa Branca", "G   D\\nla la"), musica("local-2", "Xote", "C")))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.musicas.importados").value(2))
				.andExpect(jsonPath("$.musicas.pulados").value(0))
				.andExpect(jsonPath("$.correcoes.importados").value(2))
				.andExpect(jsonPath("$.acordesSabidos.importados").value(2))
				.andExpect(jsonPath("$.acordesSabidos.pulados").value(1))
				.andExpect(jsonPath("$.configuracaoImportada").value(true));

		getComo(s, "/api/musicas?busca=asa")
				.andExpect(jsonPath("$[0].titulo").value("Asa Branca"))
				.andExpect(jsonPath("$[0].texto").value("G   D\nla la"))
				.andExpect(jsonPath("$[0].favorita").value(true))
				.andExpect(jsonPath("$[0].transposicao").value(-2))
				.andExpect(jsonPath("$[0].criadoEm").value("2026-03-01T10:00:00Z"))
				.andExpect(jsonPath("$[0].atualizadoEm").value("2026-03-02T10:00:00Z"))
				.andExpect(jsonPath("$[0].abertaEm").value("2026-03-03T10:00:00Z"));
		// O id é novo; o local fica só como origem_id.
		assertThat(jdbc.queryForList("select origem_id from musica where usuario_id = ? order by origem_id", String.class, s.id()))
				.containsExactly("local-1", "local-2");
		getComo(s, "/api/correcoes").andExpect(jsonPath("$[*].simbolo", contains("Am7", "C")));
		getComo(s, "/api/acordes-sabidos").andExpect(jsonPath("$", contains("Am7", "C")));
		getComo(s, "/api/configuracoes").andExpect(jsonPath("$.tamanhoLetra").value(19));
	}

	@Test
	void repetirOLoteNaoDuplicaNada() throws Exception {
		Sessao s = novaConta("Ana");
		String corpo = """
				{"musicas": [%s],
				 "correcoes": [{"instrumento": "sanfona", "simbolo": "Am7", "atualizadaEm": "2026-05-01T10:00:00Z",
				                "baixos": [], "teclas": [57]}],
				 "acordesSabidos": ["Am7"],
				 "configuracao": {"instrumento": "violao", "baixos": 80, "tema": "dark", "tamanhoLetra": 19,
				                  "acompanhar": false, "velocidade": 3}}""".formatted(musica("local-1", "Asa Branca", "G"));
		postComo(s, "/api/importar", corpo).andExpect(status().isOk());
		postComo(s, "/api/importar", corpo)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.musicas.importados").value(0))
				.andExpect(jsonPath("$.musicas.pulados").value(1))
				.andExpect(jsonPath("$.correcoes.pulados").value(1))
				.andExpect(jsonPath("$.acordesSabidos.pulados").value(1))
				.andExpect(jsonPath("$.configuracaoImportada").value(false));
		assertThat(quantasMusicas(s)).isEqualTo(1);
		getComo(s, "/api/correcoes").andExpect(jsonPath("$.length()").value(1));
	}

	@Test
	void retomaDepoisDeCairNoMeioSemDuplicar() throws Exception {
		Sessao s = novaConta("Ana");
		postComo(s, "/api/importar", lote(musicas(1, 50, "C"))).andExpect(jsonPath("$.musicas.importados").value(50));
		// O front caiu e reenviou a partir da 26ª: as 25 que já tinham entrado são puladas.
		postComo(s, "/api/importar", lote(musicas(26, 75, "C")))
				.andExpect(jsonPath("$.musicas.importados").value(25))
				.andExpect(jsonPath("$.musicas.pulados").value(25));
		assertThat(quantasMusicas(s)).isEqualTo(75);
	}

	@Test
	void mesmaMusicaDuasVezesNoLoteEntraUmaVez() throws Exception {
		Sessao s = novaConta("Ana");
		postComo(s, "/api/importar", lote(List.of(musica("local-1", "A", "C"), musica("local-1", "A de novo", "C"))))
				.andExpect(jsonPath("$.musicas.importados").value(1))
				.andExpect(jsonPath("$.musicas.pulados").value(1));
		getComo(s, "/api/musicas").andExpect(jsonPath("$[0].titulo").value("A"));
	}

	@Test
	void musicaCriadaNaContaNaoConflitaComALocal() throws Exception {
		Sessao s = novaConta("Ana");
		novaMusica(s, "Feita na conta");
		postComo(s, "/api/importar", lote(musicas(1, 1, "C"))).andExpect(jsonPath("$.musicas.importados").value(1));
		assertThat(quantasMusicas(s)).isEqualTo(2);
	}

	@Test
	void correcaoMaisRecenteGanha() throws Exception {
		Sessao s = novaConta("Ana");
		putComo(s, "/api/correcoes/sanfona?simbolo=Am7", "{\"baixos\": [], \"teclas\": [60]}").andExpect(status().isOk());
		// Uma antiga (de maio) não substitui a que acabou de ser salva na conta.
		postComo(s, "/api/importar", """
				{"correcoes": [{"instrumento": "sanfona", "simbolo": "Am7", "atualizadaEm": "2026-05-01T10:00:00Z",
				                "baixos": [], "teclas": [57]}]}""")
				.andExpect(jsonPath("$.correcoes.pulados").value(1));
		getComo(s, "/api/correcoes/sanfona?simbolo=Am7").andExpect(jsonPath("$.teclas", contains(60)));
		// Uma do futuro (editada no navegador depois) substitui.
		postComo(s, "/api/importar", """
				{"correcoes": [{"instrumento": "sanfona", "simbolo": "Am7", "atualizadaEm": "2099-01-01T00:00:00Z",
				                "baixos": [], "teclas": [57]}]}""")
				.andExpect(jsonPath("$.correcoes.importados").value(1));
		getComo(s, "/api/correcoes/sanfona?simbolo=Am7").andExpect(jsonPath("$.teclas", contains(57)));
	}

	@Test
	void configuracaoDaContaNaoESubstituida() throws Exception {
		Sessao s = novaConta("Ana");
		putComo(s, "/api/configuracoes", """
				{"instrumento": "sanfona", "baixos": 80, "tema": "light", "tamanhoLetra": 17, "acompanhar": true, "velocidade": 2}""")
				.andExpect(status().isOk());
		postComo(s, "/api/importar", """
				{"configuracao": {"instrumento": "violao", "baixos": 80, "tema": "dark", "tamanhoLetra": 25,
				                  "acompanhar": false, "velocidade": 5}}""")
				.andExpect(jsonPath("$.configuracaoImportada").value(false));
		getComo(s, "/api/configuracoes").andExpect(jsonPath("$.tema").value("light"));
	}

	@Test
	void loteVazioFunciona() throws Exception {
		Sessao s = novaConta("Ana");
		postComo(s, "/api/importar", "{}")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.musicas.importados").value(0))
				.andExpect(jsonPath("$.configuracaoImportada").value(false));
	}

	@Test
	void ate50MusicasPorLote() throws Exception {
		Sessao s = novaConta("Ana");
		postComo(s, "/api/importar", lote(musicas(1, 51, "C")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.mensagem").value("musicas: até 50 músicas por lote"));
		assertThat(quantasMusicas(s)).isZero();
	}

	@Test
	void umItemInvalidoRecusaOLoteInteiro() throws Exception {
		Sessao s = novaConta("Ana");
		List<String> lista = new ArrayList<>(musicas(1, 3, "C"));
		lista.add(musica("local-4", "", "C"));
		postComo(s, "/api/importar", lote(lista))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.mensagem").value("musicas[3].titulo: é obrigatório"));
		postComo(s, "/api/importar", """
				{"musicas": [%s],
				 "correcoes": [{"instrumento": "violao", "simbolo": "C", "atualizadaEm": "2026-05-01T10:00:00Z",
				                "cordas": [0, 0, 0], "casaInicial": 1}]}""".formatted(musica("local-9", "X", "C")))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.mensagem").value("correcoes[0].cordas: 6 valores, da 6ª para a 1ª corda"));
		postComo(s, "/api/importar", "{\"correcoes\": [{\"instrumento\": \"sanfona\", \"simbolo\": \"C\", \"baixos\": [], \"teclas\": []}]}")
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.mensagem").value("correcoes[0].atualizadaEm: é obrigatório"));
		postComo(s, "/api/importar", "{\"acordesSabidos\": [\"A m\"]}").andExpect(status().isBadRequest());
		assertThat(quantasMusicas(s)).isZero();
	}

	@Test
	void loteCheioCabeNos3MbEOsOutrosEndpointsContinuamCom512Kb() throws Exception {
		Sessao s = novaConta("Ana");
		// 50 músicas de quase 50 KB: cerca de 2,5 MB, acima dos 512 KB dos outros endpoints.
		String texto = "C G Am F ".repeat(5_000);
		postComo(s, "/api/importar", lote(musicas(1, 50, texto)))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.musicas.importados").value(50));

		String grande = "{\"acordesSabidos\": [], \"x\": \"" + "a".repeat(3 * 1024 * 1024) + "\"}";
		postComo(s, "/api/importar", grande)
				.andExpect(status().isContentTooLarge())
				.andExpect(jsonPath("$.codigo").value("corpo_grande_demais"));
		postComo(s, "/api/musicas", "{\"titulo\": \"a\", \"texto\": \"" + "a".repeat(600 * 1024) + "\"}")
				.andExpect(status().isContentTooLarge());
	}
}
