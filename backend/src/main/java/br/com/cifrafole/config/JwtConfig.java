package br.com.cifrafole.config;

import java.nio.charset.StandardCharsets;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

/** Chave HS256 dos access tokens, lida de JWT_SECRET. Sem chave forte, o app não sobe. */
@Configuration
public class JwtConfig {

	/** Emissor gravado e conferido em todo token. */
	public static final String EMISSOR = "cifrafole";

	static final int TAMANHO_MINIMO = 32;

	@Bean
	SecretKey chaveJwt(CifrafoleProperties props) {
		String segredo = props.jwt().secret();
		if (segredo == null || segredo.getBytes(StandardCharsets.UTF_8).length < TAMANHO_MINIMO) {
			throw new IllegalStateException("JWT_SECRET ausente ou curto demais: use pelo menos " + TAMANHO_MINIMO
					+ " bytes aleatórios (ex.: openssl rand -base64 48).");
		}
		return new SecretKeySpec(segredo.getBytes(StandardCharsets.UTF_8), "HmacSHA256");
	}

	@Bean
	JwtEncoder jwtEncoder(SecretKey chaveJwt) {
		return new NimbusJwtEncoder(new ImmutableSecret<>(chaveJwt));
	}

	@Bean
	JwtDecoder jwtDecoder(SecretKey chaveJwt) {
		NimbusJwtDecoder decoder = NimbusJwtDecoder.withSecretKey(chaveJwt).macAlgorithm(MacAlgorithm.HS256).build();
		// Confere assinatura, validade (exp/nbf) e emissor.
		decoder.setJwtValidator(JwtValidators.createDefaultWithIssuer(EMISSOR));
		return decoder;
	}
}
