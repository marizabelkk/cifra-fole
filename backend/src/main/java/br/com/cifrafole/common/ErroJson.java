package br.com.cifrafole.common;

import java.io.IOException;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** Escreve um {@link ErroResponse} direto na resposta, fora dos controllers (filtros, segurança). */
@Component
public class ErroJson {

	private final JsonMapper json;

	public ErroJson(JsonMapper json) {
		this.json = json;
	}

	public void escrever(HttpServletResponse response, int status, String codigo, String mensagem) throws IOException {
		response.setStatus(status);
		response.setCharacterEncoding("UTF-8");
		response.setContentType(MediaType.APPLICATION_JSON_VALUE);
		json.writeValue(response.getOutputStream(), new ErroResponse(codigo, mensagem));
	}
}
