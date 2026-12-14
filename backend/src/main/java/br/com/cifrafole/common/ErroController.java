package br.com.cifrafole.common;

import jakarta.servlet.RequestDispatcher;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.boot.webmvc.error.ErrorController;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Substitui a página /error padrão do Spring, para que erros que não passam pelos
 * controllers (ex.: um filtro) também saiam no formato {codigo, mensagem}.
 */
@RestController
public class ErroController implements ErrorController {

	@RequestMapping("/error")
	ResponseEntity<ErroResponse> erro(HttpServletRequest request) {
		Object codigo = request.getAttribute(RequestDispatcher.ERROR_STATUS_CODE);
		HttpStatus status = codigo instanceof Integer n ? HttpStatus.resolve(n) : null;
		if (status == null) status = HttpStatus.INTERNAL_SERVER_ERROR;
		return switch (status) {
			case NOT_FOUND -> ApiExceptionHandler.erro(status, Erros.NAO_ENCONTRADO, "Endereço não encontrado.");
			case UNAUTHORIZED -> ApiExceptionHandler.erro(status, Erros.NAO_AUTENTICADO, "Entre na sua conta para continuar.");
			case FORBIDDEN -> ApiExceptionHandler.erro(status, Erros.ACESSO_NEGADO, "Você não tem acesso a isto.");
			case CONTENT_TOO_LARGE -> ApiExceptionHandler.erro(status, Erros.CORPO_GRANDE_DEMAIS, "Os dados enviados são grandes demais.");
			case BAD_REQUEST -> ApiExceptionHandler.erro(status, Erros.DADOS_INVALIDOS, "Requisição inválida.");
			default -> ApiExceptionHandler.erro(status.is4xxClientError() ? status : HttpStatus.INTERNAL_SERVER_ERROR,
					status.is4xxClientError() ? Erros.DADOS_INVALIDOS : Erros.ERRO_INTERNO,
					status.is4xxClientError() ? "Requisição inválida." : "Algo deu errado no servidor. Tente de novo.");
		};
	}
}
