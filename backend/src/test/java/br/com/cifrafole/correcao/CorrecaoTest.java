package br.com.cifrafole.correcao;

import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.cifrafole.DadosTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Correções de acordes: violão e sanfona separados, só o formato é conferido. */
class CorrecaoTest extends DadosTest {

	static final String SANFONA = """
			{"baixos": [{"row": "baixo", "note": "A"}, {"row": "menor", "note": "A"}], "teclas": [57, 60, 64, 67]}""";
	static final String VIOLAO = """
			{"cordas": [-1, 3, 5, 5, 5, 3], "casaInicial": 3, "pestana": {"casa": 3, "daCorda": 1, "ateCorda": 5}}""";

	@Test
	void salvaEBuscaNoFormatoDoFront() throws Exception {
		Sessao s = novaConta("Ana");
		putComo(s, "/api/correcoes/sanfona?simbolo=Am7", SANFONA)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.instrumento").value("sanfona"))
				.andExpect(jsonPath("$.simbolo").value("Am7"))
				.andExpect(jsonPath("$.atualizadaEm").isNotEmpty())
				.andExpect(jsonPath("$.baixos[1].row").value("menor"))
				.andExpect(jsonPath("$.teclas", contains(57, 60, 64, 67)));
		putComo(s, "/api/correcoes/violao?simbolo=Am7", VIOLAO)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.cordas", contains(-1, 3, 5, 5, 5, 3)))
				.andExpect(jsonPath("$.casaInicial").value(3))
				.andExpect(jsonPath("$.pestana.daCorda").value(1));

		getComo(s, "/api/correcoes")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[*].instrumento", contains("sanfona", "violao")));
		getComo(s, "/api/correcoes/violao?simbolo=Am7")
				.andExpect(jsonPath("$.casaInicial").value(3))
				.andExpect(jsonPath("$.baixos").doesNotExist());
	}

	@Test
	void simboloComBarraESustenidoVaiNaQuery() throws Exception {
		Sessao s = novaConta("Ana");
		putComo(s, "/api/correcoes/sanfona?simbolo=F7M/C", SANFONA).andExpect(status().isOk());
		putSimbolo(s, "/api/correcoes/sanfona", "F#m", SANFONA)
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.simbolo").value("F#m"));
		getComo(s, "/api/correcoes/sanfona?simbolo=F7M/C").andExpect(jsonPath("$.simbolo").value("F7M/C"));
		// F7M/C e F7M são acordes diferentes.
		getComo(s, "/api/correcoes/sanfona?simbolo=F7M").andExpect(status().isNotFound());
	}

	@Test
	void salvarDeNovoSubstituiEApagarUmInstrumentoNaoMexeNoOutro() throws Exception {
		Sessao s = novaConta("Ana");
		putComo(s, "/api/correcoes/sanfona?simbolo=C", SANFONA).andExpect(status().isOk());
		putComo(s, "/api/correcoes/violao?simbolo=C", VIOLAO).andExpect(status().isOk());
		putComo(s, "/api/correcoes/sanfona?simbolo=C", "{\"baixos\": [], \"teclas\": [60]}")
				.andExpect(jsonPath("$.teclas", contains(60)));
		getComo(s, "/api/correcoes").andExpect(jsonPath("$.length()").value(2));

		deleteComo(s, "/api/correcoes/violao?simbolo=C").andExpect(status().isNoContent());
		getComo(s, "/api/correcoes/violao?simbolo=C").andExpect(status().isNotFound());
		getComo(s, "/api/correcoes/sanfona?simbolo=C").andExpect(status().isOk());
		// Apagar o que não existe também dá 204 (voltar ao automático pode repetir).
		deleteComo(s, "/api/correcoes/violao?simbolo=C").andExpect(status().isNoContent());
	}

	@Test
	void camposDoOutroInstrumentoNaoSaoGuardados() throws Exception {
		Sessao s = novaConta("Ana");
		putComo(s, "/api/correcoes/sanfona?simbolo=G", """
				{"baixos": [], "teclas": [55], "cordas": [3, 2, 0, 0, 0, 3], "casaInicial": 1}""")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.cordas").doesNotExist());
	}

	@ParameterizedTest
	@ValueSource(strings = {
			"{\"baixos\": [{\"row\": \"diminuto\", \"note\": \"A\"}], \"teclas\": []}",
			"{\"baixos\": [{\"row\": \"baixo\", \"note\": \"H\"}], \"teclas\": []}",
			"{\"baixos\": [{\"row\": \"baixo\", \"note\": \"Lá\"}], \"teclas\": []}",
			"{\"baixos\": [], \"teclas\": [128]}",
			"{\"baixos\": [], \"teclas\": [-1]}",
			"{\"baixos\": []}",
			"{\"teclas\": []}" })
	void sanfonaComFormatoErradoDa400(String corpo) throws Exception {
		Sessao s = novaConta("Ana");
		putComo(s, "/api/correcoes/sanfona?simbolo=C", corpo)
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.codigo").value("dados_invalidos"));
	}

	@ParameterizedTest
	@ValueSource(strings = {
			"{\"cordas\": [0, 3, 2, 0, 1], \"casaInicial\": 1}",
			"{\"cordas\": [0, 3, 2, 0, 1, 0, 0], \"casaInicial\": 1}",
			"{\"cordas\": [-2, 3, 2, 0, 1, 0], \"casaInicial\": 1}",
			"{\"cordas\": [0, 25, 2, 0, 1, 0], \"casaInicial\": 1}",
			"{\"cordas\": [0, 3, 2, 0, 1, 0], \"casaInicial\": 13}",
			"{\"cordas\": [0, 3, 2, 0, 1, 0], \"casaInicial\": 0}",
			"{\"cordas\": [0, 3, 2, 0, 1, 0]}",
			"{\"cordas\": [0, 3, 2, 0, 1, 0], \"casaInicial\": 1, \"pestana\": {\"casa\": 1, \"daCorda\": 3, \"ateCorda\": 3}}",
			"{\"cordas\": [0, 3, 2, 0, 1, 0], \"casaInicial\": 1, \"pestana\": {\"casa\": 1, \"daCorda\": 0, \"ateCorda\": 6}}",
			"{\"cordas\": [0, 3, 2, 0, 1, 0], \"casaInicial\": 1, \"pestana\": {\"casa\": 0, \"daCorda\": 0, \"ateCorda\": 5}}" })
	void violaoComFormatoErradoDa400(String corpo) throws Exception {
		Sessao s = novaConta("Ana");
		putComo(s, "/api/correcoes/violao?simbolo=C", corpo)
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.codigo").value("dados_invalidos"));
	}

	@Test
	void instrumentoOuSimboloInvalidos() throws Exception {
		Sessao s = novaConta("Ana");
		putComo(s, "/api/correcoes/piano?simbolo=C", SANFONA).andExpect(status().isBadRequest());
		putComo(s, "/api/correcoes/sanfona?simbolo=A m7", SANFONA).andExpect(status().isBadRequest());
		putComo(s, "/api/correcoes/sanfona?simbolo=" + "A".repeat(41), SANFONA).andExpect(status().isBadRequest());
		putComo(s, "/api/correcoes/sanfona", SANFONA).andExpect(status().isBadRequest());
		getComo(s, "/api/correcoes").andExpect(jsonPath("$.length()").value(0));
	}
}
