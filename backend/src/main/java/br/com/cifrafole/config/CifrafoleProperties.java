package br.com.cifrafole.config;

import java.time.Duration;
import java.util.List;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Positive;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

/**
 * Configurações próprias do CifraFole (prefixo {@code cifrafole}).
 *
 * @param corsOrigins domínios do front que podem chamar a API pelo navegador (CORS_ORIGIN)
 * @param jwt         assinatura e validade dos tokens
 * @param limite      limite de tentativas no login e no cadastro
 * @param youtube     busca de vídeos (YouTube Data API v3)
 */
@Validated
@ConfigurationProperties("cifrafole")
public record CifrafoleProperties(
		@NotEmpty List<String> corsOrigins,
		@Valid @NotNull Jwt jwt,
		@Valid @NotNull @DefaultValue Limite limite,
		@Valid @NotNull @DefaultValue Youtube youtube) {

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

	/**
	 * Tentativas aceitas em cada rota (login, cadastro) dentro da janela.
	 *
	 * @param porEmail por e-mail informado
	 * @param porIp    por IP de origem
	 * @param janela   tamanho da janela deslizante
	 */
	public record Limite(
			@DefaultValue("5") @Positive int porEmail,
			@DefaultValue("20") @Positive int porIp,
			@DefaultValue("1m") @NotNull Duration janela) {
	}

	/**
	 * @param chave        YOUTUBE_API_KEY; vazia, a API sobe e só a busca fica indisponível
	 * @param url          endereço da API do YouTube (trocado nos testes)
	 * @param buscasPorDia buscas novas por pessoa com login em 24 horas (as do cache não contam)
	 * @param buscasPorIp  o mesmo, por IP, para quem não entrou
	 * @param cache        por quanto tempo um resultado é reaproveitado
	 */
	public record Youtube(
			@DefaultValue("") @NotNull String chave,
			@DefaultValue("https://www.googleapis.com/youtube/v3") @NotNull String url,
			@DefaultValue("30") @Positive int buscasPorDia,
			@DefaultValue("10") @Positive int buscasPorIp,
			@DefaultValue("7d") @NotNull Duration cache) {
	}
}
