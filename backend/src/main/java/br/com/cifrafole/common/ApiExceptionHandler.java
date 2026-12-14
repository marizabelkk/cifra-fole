package br.com.cifrafole.common;

import jakarta.validation.ConstraintViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.servlet.resource.NoResourceFoundException;

/** Converte as exceções dos controllers em {@link ErroResponse}. Nunca expõe detalhes internos. */
@RestControllerAdvice
public class ApiExceptionHandler {

	private static final Logger log = LoggerFactory.getLogger(ApiExceptionHandler.class);

	@ExceptionHandler(ApiException.class)
	ResponseEntity<ErroResponse> api(ApiException e) {
		ResponseEntity<ErroResponse> resposta = erro(e.status(), e.codigo(), e.getMessage());
		if (e instanceof MuitasTentativasException muitas) {
			return ResponseEntity.status(e.status())
					.header("Retry-After", String.valueOf(muitas.esperaSegundos()))
					.body(resposta.getBody());
		}
		if (Erros.NAO_AUTENTICADO.equals(e.codigo())) {
			// Mesmo cabeçalho que a segurança manda quando o token é recusado.
			return ResponseEntity.status(e.status()).header("WWW-Authenticate", "Bearer").body(resposta.getBody());
		}
		return resposta;
	}

	@ExceptionHandler(MethodArgumentNotValidException.class)
	ResponseEntity<ErroResponse> validacao(MethodArgumentNotValidException e) {
		FieldError campo = e.getBindingResult().getFieldError();
		String mensagem = campo != null
				? campo.getField() + ": " + campo.getDefaultMessage()
				: "Dados inválidos.";
		return erro(HttpStatus.BAD_REQUEST, Erros.DADOS_INVALIDOS, mensagem);
	}

	@ExceptionHandler({ HandlerMethodValidationException.class, ConstraintViolationException.class })
	ResponseEntity<ErroResponse> validacaoParametros(Exception e) {
		return erro(HttpStatus.BAD_REQUEST, Erros.DADOS_INVALIDOS, "Dados inválidos.");
	}

	@ExceptionHandler(HttpMessageNotReadableException.class)
	ResponseEntity<ErroResponse> jsonInvalido(HttpMessageNotReadableException e) {
		for (Throwable t = e; t != null; t = t.getCause()) {
			if (t instanceof LimiteCorpoFilter.CorpoGrandeDemaisException) {
				return erro(HttpStatus.CONTENT_TOO_LARGE, Erros.CORPO_GRANDE_DEMAIS, LimiteCorpoFilter.MENSAGEM);
			}
		}
		return erro(HttpStatus.BAD_REQUEST, Erros.JSON_INVALIDO, "O corpo da requisição não é um JSON válido.");
	}

	@ExceptionHandler({ MethodArgumentTypeMismatchException.class, MissingServletRequestParameterException.class })
	ResponseEntity<ErroResponse> parametro(Exception e) {
		return erro(HttpStatus.BAD_REQUEST, Erros.PARAMETRO_INVALIDO, "Parâmetro inválido ou ausente.");
	}

	@ExceptionHandler(NoResourceFoundException.class)
	ResponseEntity<ErroResponse> naoEncontrado(NoResourceFoundException e) {
		return erro(HttpStatus.NOT_FOUND, Erros.NAO_ENCONTRADO, "Endereço não encontrado.");
	}

	@ExceptionHandler(HttpRequestMethodNotSupportedException.class)
	ResponseEntity<ErroResponse> metodo(HttpRequestMethodNotSupportedException e) {
		return erro(HttpStatus.METHOD_NOT_ALLOWED, Erros.METODO_NAO_PERMITIDO, "Método não permitido neste endereço.");
	}

	@ExceptionHandler(HttpMediaTypeNotSupportedException.class)
	ResponseEntity<ErroResponse> tipo(HttpMediaTypeNotSupportedException e) {
		return erro(HttpStatus.UNSUPPORTED_MEDIA_TYPE, Erros.TIPO_NAO_SUPORTADO, "Envie os dados como application/json.");
	}

	@ExceptionHandler(Exception.class)
	ResponseEntity<ErroResponse> inesperado(Exception e) {
		log.error("Erro inesperado", e);
		return erro(HttpStatus.INTERNAL_SERVER_ERROR, Erros.ERRO_INTERNO, "Algo deu errado no servidor. Tente de novo.");
	}

	static ResponseEntity<ErroResponse> erro(HttpStatus status, String codigo, String mensagem) {
		return ResponseEntity.status(status).body(new ErroResponse(codigo, mensagem));
	}
}
