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
 * Limita o tamanho do corpo das requisições antes de ler o JSON. Passou, 413
 * {@code corpo_grande_demais}.
 * <ul>
 * <li>{@value #LIMITE_BYTES} bytes (512 KB) em geral: a cifra tem até 50 KB, e com as aspas e
 * quebras de linha escapadas no JSON sobra espaço;</li>
 * <li>{@value #LIMITE_IMPORTAR_BYTES} bytes (3 MB) em {@code /api/importar}, que recebe lotes de
 * até 50 músicas.</li>
 * </ul>
 *
 * <p>Com Content-Length, recusa sem ler nada. Sem ele (envio em partes), conta os bytes
 * enquanto lê e para ao passar do limite.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
public class LimiteCorpoFilter extends OncePerRequestFilter {

	public static final long LIMITE_BYTES = 512 * 1024;
	public static final long LIMITE_IMPORTAR_BYTES = 3 * 1024 * 1024;
	static final String IMPORTAR = "/api/importar";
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
		long limite = IMPORTAR.equals(request.getRequestURI()) ? LIMITE_IMPORTAR_BYTES : LIMITE_BYTES;
		if (request.getContentLengthLong() > limite) {
			erroJson.escrever(response, 413, Erros.CORPO_GRANDE_DEMAIS, MENSAGEM);
			return;
		}
		chain.doFilter(new Limitado(request, limite), response);
	}

	private static final class Limitado extends HttpServletRequestWrapper {

		private final long limite;
		private ServletInputStream entrada;

		Limitado(HttpServletRequest request, long limite) {
			super(request);
			this.limite = limite;
		}

		@Override
		public ServletInputStream getInputStream() throws IOException {
			if (entrada == null) entrada = new Contador(super.getInputStream(), limite);
			return entrada;
		}
	}

	private static final class Contador extends ServletInputStream {

		private final ServletInputStream original;
		private final long limite;
		private long lidos;

		Contador(ServletInputStream original, long limite) {
			this.original = original;
			this.limite = limite;
		}

		private int contar(int n) throws IOException {
			if (n > 0) {
				lidos += n;
				if (lidos > limite) throw new CorpoGrandeDemaisException();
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
