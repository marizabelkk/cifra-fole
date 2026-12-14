package br.com.cifrafole.common;

import java.io.IOException;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ReadListener;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletInputStream;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletRequestWrapper;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Limita o tamanho do corpo de qualquer requisição a {@value #LIMITE_BYTES} bytes, antes de
 * ler o JSON. A cifra tem até 50 KB; com as aspas e quebras de linha escapadas no JSON,
 * 512 KB sobra. Passou, 413 {@code corpo_grande_demais}.
 *
 * <p>Com Content-Length, recusa sem ler nada. Sem ele (envio em partes), conta os bytes
 * enquanto lê e para ao passar do limite.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class LimiteCorpoFilter extends OncePerRequestFilter {

	public static final long LIMITE_BYTES = 512 * 1024;
	static final String MENSAGEM = "Os dados enviados são grandes demais.";

	private final ErroJson erroJson;

	LimiteCorpoFilter(ErroJson erroJson) {
		this.erroJson = erroJson;
	}

	/** Lançada ao ler além do limite; vira 413 em {@link ApiExceptionHandler}. */
	public static class CorpoGrandeDemaisException extends IOException {
		CorpoGrandeDemaisException() {
			super(MENSAGEM);
		}
	}

	@Override
	protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
			throws ServletException, IOException {
		if (request.getContentLengthLong() > LIMITE_BYTES) {
			erroJson.escrever(response, 413, Erros.CORPO_GRANDE_DEMAIS, MENSAGEM);
			return;
		}
		chain.doFilter(new Limitado(request), response);
	}

	private static final class Limitado extends HttpServletRequestWrapper {

		private ServletInputStream entrada;

		Limitado(HttpServletRequest request) {
			super(request);
		}

		@Override
		public ServletInputStream getInputStream() throws IOException {
			if (entrada == null) entrada = new Contador(super.getInputStream());
			return entrada;
		}
	}

	private static final class Contador extends ServletInputStream {

		private final ServletInputStream original;
		private long lidos;

		Contador(ServletInputStream original) {
			this.original = original;
		}

		private int contar(int n) throws IOException {
			if (n > 0) {
				lidos += n;
				if (lidos > LIMITE_BYTES) throw new CorpoGrandeDemaisException();
			}
			return n;
		}

		@Override
		public int read() throws IOException {
			int b = original.read();
			if (b >= 0) contar(1);
			return b;
		}

		@Override
		public int read(byte[] b, int off, int len) throws IOException {
			return contar(original.read(b, off, len));
		}

		@Override
		public boolean isFinished() {
			return original.isFinished();
		}

		@Override
		public boolean isReady() {
			return original.isReady();
		}

		@Override
		public void setReadListener(ReadListener listener) {
			original.setReadListener(listener);
		}
	}
}
