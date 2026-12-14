package br.com.cifrafole.auth;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.Base64;
import java.util.UUID;
import java.util.function.Consumer;

import javax.crypto.spec.SecretKeySpec;

import br.com.cifrafole.IntegrationTest;
import br.com.cifrafole.config.JwtConfig;
import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;

/**
 * O access token é a única forma de entrar nas rotas protegidas, e quem manda é o
 * token: um usuário só enxerga a própria conta. Tokens adulterados, vencidos, de outro
 * emissor, sem assinatura ou com outra chave são recusados.
 */
class SegurancaTokenTest extends IntegrationTest {

	@Autowired
	JwtEncoder encoderDaApi;

	@Autowired
	JdbcTemplate jdbc;

	/** Token assinado com a chave da API, com claims ajustáveis. */
	private String tokenDaApi(UUID sub, Consumer<JwtClaimsSet.Builder> ajuste) {
		return assinar(encoderDaApi, sub, ajuste);
	}

	private static String assinar(JwtEncoder encoder, UUID sub, Consumer<JwtClaimsSet.Builder> ajuste) {
		Instant agora = Instant.now();
		JwtClaimsSet.Builder claims = JwtClaimsSet.builder()
				.issuer(JwtConfig.EMISSOR)
				.subject(sub.toString())
				.issuedAt(agora)
				.expiresAt(agora.plusSeconds(600));
		ajuste.accept(claims);
		return encoder.encode(JwtEncoderParameters.from(JwsHeader.with(MacAlgorithm.HS256).build(), claims.build()))
				.getTokenValue();
	}

	private void recusado(String token) throws Exception {
		mvc.perform(get("/api/eu").header("Authorization", "Bearer " + token))
				.andExpect(status().isUnauthorized())
				.andExpect(header().exists("WWW-Authenticate"))
				.andExpect(jsonPath("$.codigo").value("nao_autenticado"));
	}

	@Test
	void comTokenVeSoAPropriaConta() throws Exception {
		Sessao ana = novaConta("Ana");
		Sessao bia = novaConta("Bia");
		mvc.perform(get("/api/eu").header("Authorization", ana.bearer()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(ana.id().toString()))
				.andExpect(jsonPath("$.email").value(ana.email()));
		mvc.perform(get("/api/eu").header("Authorization", bia.bearer()))
				.andExpect(status().isOk())
				.andExpect(jsonPath("$.id").value(bia.id().toString()));
	}

	@Test
	void semToken() throws Exception {
		mvc.perform(get("/api/eu"))
				.andExpect(status().isUnauthorized())
				.andExpect(jsonPath("$.codigo").value("nao_autenticado"));
	}

	@Test
	void tokenMalformado() throws Exception {
		recusado("isto-nao-e-um-jwt");
	}

	@Test
	void tokenAssinadoComOutraChave() throws Exception {
		Sessao ana = novaConta("Ana");
		var outraChave = new SecretKeySpec("outra-chave-com-mais-de-32-bytes-abcdefgh".getBytes(StandardCharsets.UTF_8),
				"HmacSHA256");
		recusado(assinar(new NimbusJwtEncoder(new ImmutableSecret<>(outraChave)), ana.id(), c -> {
		}));
	}

	@Test
	void trocarOUsuarioDentroDoTokenQuebraAAssinatura() throws Exception {
		Sessao ana = novaConta("Ana");
		Sessao bia = novaConta("Bia");
		// Ana pega o próprio token e troca o "sub" pelo id da Bia, mantendo a assinatura.
		String[] partes = ana.token().split("\\.");
		String payload = new String(Base64.getUrlDecoder().decode(partes[1]), StandardCharsets.UTF_8)
				.replace(ana.id().toString(), bia.id().toString());
		String adulterado = partes[0] + "."
				+ Base64.getUrlEncoder().withoutPadding().encodeToString(payload.getBytes(StandardCharsets.UTF_8))
				+ "." + partes[2];
		recusado(adulterado);
	}

	@Test
	void tokenSemAssinaturaAlgNone() throws Exception {
		Sessao ana = novaConta("Ana");
		String cabecalho = Base64.getUrlEncoder().withoutPadding()
				.encodeToString("{\"alg\":\"none\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));
		String payload = ana.token().split("\\.")[1];
		recusado(cabecalho + "." + payload + ".");
	}

	@Test
	void tokenVencido() throws Exception {
		Sessao ana = novaConta("Ana");
		Instant antes = Instant.now().minusSeconds(3600);
		recusado(tokenDaApi(ana.id(), c -> c.issuedAt(antes).expiresAt(antes.plusSeconds(900))));
	}

	@Test
	void tokenDeOutroEmissor() throws Exception {
		Sessao ana = novaConta("Ana");
		recusado(tokenDaApi(ana.id(), c -> c.issuer("outro-sistema")));
	}

	@Test
	void tokenDeContaQueNaoExisteMais() throws Exception {
		Sessao ana = novaConta("Ana");
		jdbc.update("delete from usuario where id = ?", ana.id());
		recusado(ana.token());
	}

	@Test
	void refreshTokenNaoServeComoAccessToken() throws Exception {
		Sessao ana = novaConta("Ana");
		recusado(ana.refreshToken());
	}
}
