package br.com.cifrafole.config;

import java.util.List;

import jakarta.validation.constraints.NotEmpty;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

/**
 * Configurações próprias do CifraFole (prefixo {@code cifrafole}).
 *
 * @param corsOrigins domínios do front que podem chamar a API pelo navegador (CORS_ORIGIN)
 */
@Validated
@ConfigurationProperties("cifrafole")
public record CifrafoleProperties(@NotEmpty List<String> corsOrigins) {
}
