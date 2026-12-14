package br.com.cifrafole.correcao;

import java.time.Instant;
import java.util.List;

/**
 * JSON das correções, no formato do front ({@code correcoesRepository.ts}): os campos do
 * desenho ficam no mesmo nível de {@code instrumento}, {@code simbolo} e {@code atualizadaEm}.
 * Sanfona usa {@code baixos} e {@code teclas}; violão usa {@code cordas}, {@code casaInicial}
 * e {@code pestana}.
 */
public final class CorrecaoDtos {

	/** Nome do acorde já normalizado pelo front: sem espaços, até 40 caracteres. */
	public static final String SIMBOLO = "^\\S{1,40}$";
	public static final String INSTRUMENTO = "^(violao|sanfona)$";

	private CorrecaoDtos() {
	}

	/** Botão dos baixos: fileira + nota da coluna ("C", "F#", "Bb"…). */
	public record Baixo(String row, String note) {
	}

	/** Pestana do violão. Cordas contadas de 0 (Mi grave) a 5 (Mi agudo). */
	public record Pestana(Integer casa, Integer daCorda, Integer ateCorda) {
	}

	/** Corpo do PUT /api/correcoes/{instrumento}?simbolo=. */
	public record CorrecaoEntrada(
			List<Baixo> baixos,
			List<Integer> teclas,
			List<Integer> cordas,
			Integer casaInicial,
			Pestana pestana) {
	}

	/** Uma correção vinda do localStorage em POST /api/importar. */
	public record CorrecaoImportada(
			String instrumento,
			String simbolo,
			Instant atualizadaEm,
			List<Baixo> baixos,
			List<Integer> teclas,
			List<Integer> cordas,
			Integer casaInicial,
			Pestana pestana) {

		public CorrecaoEntrada entrada() {
			return new CorrecaoEntrada(baixos, teclas, cordas, casaInicial, pestana);
		}
	}
}
