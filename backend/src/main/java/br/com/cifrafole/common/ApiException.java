package br.com.cifrafole.common;

import org.springframework.http.HttpStatus;

/** Erro esperado de regra de negócio, devolvido como {@link ErroResponse}. */
public class ApiException extends RuntimeException {

	private final HttpStatus status;
	private final String codigo;

	public ApiException(HttpStatus status, String codigo, String mensagem) {
		super(mensagem);
		this.status = status;
		this.codigo = codigo;
	}

	public HttpStatus status() {
		return status;
	}

	public String codigo() {
		return codigo;
	}

	/** 404 genérico. Também usado quando o recurso existe mas é de outro usuário. */
	public static ApiException naoEncontrado(String mensagem) {
		return new ApiException(HttpStatus.NOT_FOUND, Erros.NAO_ENCONTRADO, mensagem);
	}
}
