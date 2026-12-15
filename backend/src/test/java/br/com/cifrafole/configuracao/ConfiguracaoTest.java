package br.com.cifrafole.configuracao;

import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import br.com.cifrafole.DadosTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/** Preferências: uma por usuário, só 80 baixos. */
class ConfiguracaoTest extends DadosTest {

	static final String VALIDA = """
			{"instrumento": "violao", "baixos": 80, "tema": "dark", "tamanhoLetra": 20, "acompanhar": true, "velocidade": 4,
			 "repetir": false, "esperaRepetir": 10}""";

	@Test
	void semConfiguracaoDa204DepoisGuardaESubstitui() throws Exception {
		Sessao s = novaConta("Ana");
		getComo(s, "/api/configuracoes").andExpect(status().isNoContent()).andExpect(content().string(""));

		putComo(s, "/api/configuracoes", VALIDA).andExpect(status().isOk());
		getComo(s, "/api/configuracoes")
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.instrumento").value("violao"))
				.andExpect(jsonPath("$.baixos").value(80))
				.andExpect(jsonPath("$.tema").value("dark"))
				.andExpect(jsonPath("$.tamanhoLetra").value(20))
				.andExpect(jsonPath("$.acompanhar").value(true))
				.andExpect(jsonPath("$.velocidade").value(4))
				.andExpect(jsonPath("$.repetir").value(false))
				.andExpect(jsonPath("$.esperaRepetir").value(10))
				.andExpect(jsonPath("$.esperaRepetirValida").doesNotExist());

		putComo(s, "/api/configuracoes", VALIDA.replace("\"dark\"", "\"light\"")).andExpect(status().isOk());
		getComo(s, "/api/configuracoes").andExpect(jsonPath("$.tema").value("light"));
	}

	@ParameterizedTest
	@ValueSource(strings = {
			"\"baixos\": 80|\"baixos\": 120",
			"\"baixos\": 80|\"baixos\": 48",
			"\"tema\": \"dark\"|\"tema\": \"azul\"",
			"\"instrumento\": \"violao\"|\"instrumento\": \"piano\"",
			"\"tamanhoLetra\": 20|\"tamanhoLetra\": 11",
			"\"tamanhoLetra\": 20|\"tamanhoLetra\": 29",
			"\"velocidade\": 4|\"velocidade\": 6",
			"\"esperaRepetir\": 10|\"esperaRepetir\": 4",
			"\"esperaRepetir\": 10|\"esperaRepetir\": 0",
			"\"acompanhar\": true|\"acompanhar\": null" })
	void valorForaDaFaixaDa400(String troca) throws Exception {
		Sessao s = novaConta("Ana");
		String[] de = troca.split("\\|");
		putComo(s, "/api/configuracoes", VALIDA.replace(de[0], de[1]))
				.andExpect(status().isBadRequest())
				.andExpect(jsonPath("$.codigo").value("dados_invalidos"));
		getComo(s, "/api/configuracoes").andExpect(status().isNoContent());
	}

	@Test
	void semAsOpcoesDeRepetirValemOsPadroes() throws Exception {
		Sessao s = novaConta("Ana");
		putComo(s, "/api/configuracoes", """
				{"instrumento": "violao", "baixos": 80, "tema": "dark", "tamanhoLetra": 20, "acompanhar": true, "velocidade": 4}""")
				.andExpect(status().isOk());
		getComo(s, "/api/configuracoes")
				.andExpect(jsonPath("$.repetir").value(true))
				.andExpect(jsonPath("$.esperaRepetir").value(5));
	}

	@Test
	void todosOsCamposSaoObrigatorios() throws Exception {
		Sessao s = novaConta("Ana");
		putComo(s, "/api/configuracoes", "{\"tema\": \"dark\"}").andExpect(status().isBadRequest());
	}
}
