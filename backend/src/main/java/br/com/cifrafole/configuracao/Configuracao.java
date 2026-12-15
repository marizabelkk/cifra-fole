package br.com.cifrafole.configuracao;

import java.util.Set;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/**
 * Preferências do usuário, com os valores que o front usa: tema {@code light}/{@code dark},
 * instrumento, sanfona de 80 baixos, tamanho da letra (12 a 28), "acompanhar acordes" e a
 * posição do controle de velocidade da rolagem (0 a 5). No PUT, esses são obrigatórios.
 * <p>
 * {@code repetir} e {@code esperaRepetir} (3, 5 ou 10 segundos) vieram depois: se faltarem
 * (site ainda na versão anterior), valem os padrões, ligado e 5 segundos.
 */
public record Configuracao(
		@NotNull(message = "é obrigatório") @Pattern(regexp = "^(violao|sanfona)$", message = "violao ou sanfona") String instrumento,
		@NotNull(message = "é obrigatório") @Min(value = 80, message = "só 80") @Max(value = 80, message = "só 80") Integer baixos,
		@NotNull(message = "é obrigatório") @Pattern(regexp = "^(light|dark)$", message = "light ou dark") String tema,
		@NotNull(message = "é obrigatório") @Min(value = 12, message = "de 12 a 28") @Max(value = 28, message = "de 12 a 28") Integer tamanhoLetra,
		@NotNull(message = "é obrigatório") Boolean acompanhar,
		@NotNull(message = "é obrigatório") @Min(value = 0, message = "de 0 a 5") @Max(value = 5, message = "de 0 a 5") Integer velocidade,
		Boolean repetir,
		Integer esperaRepetir) {

	private static final Set<Integer> ESPERAS = Set.of(3, 5, 10);

	public Configuracao {
		repetir = repetir == null || repetir;
		esperaRepetir = esperaRepetir == null ? Integer.valueOf(5) : esperaRepetir;
	}

	@JsonIgnore
	@AssertTrue(message = "3, 5 ou 10")
	public boolean isEsperaRepetirValida() {
		return ESPERAS.contains(esperaRepetir);
	}
}
