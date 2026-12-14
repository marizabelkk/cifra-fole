package br.com.cifrafole.acorde;

import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.cifrafole.DadosTest;
import org.junit.jupiter.api.Test;

/** Aba Acordes ("Já sei"). */
class AcordeSabidoTest extends DadosTest {

	@Test
	void marcaDesmarcaEPodeRepetir() throws Exception {
		Sessao s = novaConta("Ana");
		getComo(s, "/api/acordes-sabidos").andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));

		putComo(s, "/api/acordes-sabidos?simbolo=Am7", "").andExpect(status().isNoContent());
		putComo(s, "/api/acordes-sabidos?simbolo=Am7", "").andExpect(status().isNoContent());
		putSimbolo(s, "/api/acordes-sabidos", "F#m", "").andExpect(status().isNoContent());
		putComo(s, "/api/acordes-sabidos?simbolo=F7M/C", "").andExpect(status().isNoContent());
		getComo(s, "/api/acordes-sabidos").andExpect(jsonPath("$", contains("Am7", "F#m", "F7M/C")));

		deleteComo(s, "/api/acordes-sabidos?simbolo=Am7").andExpect(status().isNoContent());
		deleteComo(s, "/api/acordes-sabidos?simbolo=Am7").andExpect(status().isNoContent());
		getComo(s, "/api/acordes-sabidos").andExpect(jsonPath("$", contains("F#m", "F7M/C")));
	}

	@Test
	void simboloInvalidoDa400() throws Exception {
		Sessao s = novaConta("Ana");
		putComo(s, "/api/acordes-sabidos?simbolo=A m", "").andExpect(status().isBadRequest());
		putComo(s, "/api/acordes-sabidos", "").andExpect(status().isBadRequest());
	}
}
