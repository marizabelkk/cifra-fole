package br.com.cifrafole.config;

import java.time.Duration;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

/**
 * Configurações próprias do CifraFole (prefixo {@code cifrafole}).
 *
 * @param corsOrigins domínios do front que podem chamar a API pelo navegador (CORS_ORIGIN)
 * @param jwt         assinatura e validade dos tokens
 */
@Validated
@ConfigurationProperties("cifrafole")
public record CifrafoleProperties(@NotEmpty List<String> corsOrigins, @Valid @NotNull Jwt jwt) {

	/**
	 * @param secret     chave HS256 (JWT_SECRET), com pelo menos 32 bytes
	 * @param accessTtl  validade do access token (curta)
	 * @param refreshTtl validade de cada refresh token
	 */
	public record Jwt(
			String secret,
			@DefaultValue("15m") Duration accessTtl,
			@DefaultValue("30d") Duration refreshTtl) {
	}
}
