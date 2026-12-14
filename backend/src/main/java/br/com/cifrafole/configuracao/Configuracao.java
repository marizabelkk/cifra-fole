package br.com.cifrafole.configuracao;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

/**
 * Preferências do usuário, com os valores que o front usa: tema {@code light}/{@code dark},
 * instrumento, sanfona de 80 baixos, tamanho da letra (12 a 28), "acompanhar acordes" e a
 * posição do controle de velocidade da rolagem (0 a 5). No PUT, todos são obrigatórios.
 */
public record Configuracao(
		@NotNull(message = "é obrigatório") @Pattern(regexp = "^(violao|sanfona)$", message = "violao ou sanfona") String instrumento,
		@NotNull(message = "é obrigatório") @Min(value = 80, message = "só 80") @Max(value = 80, message = "só 80") Integer baixos,
		@NotNull(message = "é obrigatório") @Pattern(regexp = "^(light|dark)$", message = "light ou dark") String tema,
		@NotNull(message = "é obrigatório") @Min(value = 12, message = "de 12 a 28") @Max(value = 28, message = "de 12 a 28") Integer tamanhoLetra,
		@NotNull(message = "é obrigatório") Boolean acompanhar,
		@NotNull(message = "é obrigatório") @Min(value = 0, message = "de 0 a 5") @Max(value = 5, message = "de 0 a 5") Integer velocidade) {
}
