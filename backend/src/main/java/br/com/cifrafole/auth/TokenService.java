package br.com.cifrafole.auth;

import java.time.Instant;
import java.util.UUID;

import br.com.cifrafole.config.CifrafoleProperties;
import br.com.cifrafole.config.JwtConfig;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Service;

/** Emite access tokens: JWT HS256 de vida curta, com o id do usuário em {@code sub}. */
@Service
public class TokenService {

	public record AccessToken(String valor, Instant expiraEm) {
	}

	private final JwtEncoder encoder;
	private final CifrafoleProperties props;

	TokenService(JwtEncoder encoder, CifrafoleProperties props) {
		this.encoder = encoder;
		this.props = props;
	}

	public AccessToken emitir(UUID usuarioId) {
		Instant agora = Instant.now();
		Instant expira = agora.plus(props.jwt().accessTtl());
		JwtClaimsSet claims = JwtClaimsSet.builder()
				.issuer(JwtConfig.EMISSOR)
				.subject(usuarioId.toString())
				.issuedAt(agora)
				.expiresAt(expira)
				.id(UUID.randomUUID().toString())
				.build();
		JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
		String valor = encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
		return new AccessToken(valor, expira);
	}
}
