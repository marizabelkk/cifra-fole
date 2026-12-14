package br.com.cifrafole.common;

import org.springframework.http.HttpStatus;

/** 429: passou do limite de tentativas. Vai com o cabeçalho Retry-After (em segundos). */
public class MuitasTentativasException extends ApiException {

	private final long esperaSegundos;

	public MuitasTentativasException(long esperaSegundos) {
		super(HttpStatus.TOO_MANY_REQUESTS, Erros.MUITAS_TENTATIVAS,
				"Muitas tentativas seguidas. Espere " + esperaSegundos
						+ (esperaSegundos == 1 ? " segundo" : " segundos") + " e tente de novo.");
		this.esperaSegundos = esperaSegundos;
	}

	public long esperaSegundos() {
		return esperaSegundos;
	}
}
