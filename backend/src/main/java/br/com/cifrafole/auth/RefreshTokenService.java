package br.com.cifrafole.auth;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.HexFormat;
import java.util.UUID;

import br.com.cifrafole.common.ApiException;
import br.com.cifrafole.config.CifrafoleProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Refresh tokens com rotação: cada uso devolve um token novo e invalida o anterior.
 * Se um token já usado aparecer de novo (alguém copiou o token), a família inteira é
 * revogada e a pessoa precisa entrar de novo em todos os aparelhos daquela sessão.
 */
@Service
public class RefreshTokenService {

	private static final Logger log = LoggerFactory.getLogger(RefreshTokenService.class);
	private static final SecureRandom RANDOM = new SecureRandom();
	static final String SESSAO_INVALIDA = "sessao_invalida";

	/** Usuário dono do token e o token novo (texto puro, só existe na resposta). */
	public record Renovado(UUID usuarioId, String refreshToken) {
	}

	private final RefreshTokenRepository repo;
	private final CifrafoleProperties props;

	RefreshTokenService(RefreshTokenRepository repo, CifrafoleProperties props) {
		this.repo = repo;
		this.props = props;
	}

	/** Abre uma família nova (login ou cadastro). */
	@Transactional
	public String emitir(UUID usuarioId) {
		return criar(usuarioId, UUID.randomUUID(), Instant.now());
	}

	/**
	 * Troca o token por um novo. Não desfaz a revogação ao lançar o erro: se o token foi
	 * reaproveitado, a família tem que continuar revogada.
	 */
	@Transactional(noRollbackFor = ApiException.class)
	public Renovado renovar(String token) {
		Instant agora = Instant.now();
		RefreshToken atual = repo.findByTokenHash(hash(token)).orElseThrow(RefreshTokenService::invalida);
		if (atual.usado()) {
			int revogados = repo.revogarFamilia(atual.getFamilia(), agora);
			log.warn("Refresh token reutilizado; família {} revogada ({} tokens)", atual.getFamilia(), revogados);
			throw invalida();
		}
		if (!atual.valido(agora)) throw invalida();
		atual.marcarUsado(agora);
		return new Renovado(atual.getUsuarioId(), criar(atual.getUsuarioId(), atual.getFamilia(), agora));
	}

	/** Sair: revoga a família do token. Token desconhecido não é erro (sair é idempotente). */
	@Transactional
	public void revogar(String token) {
		repo.findByTokenHash(hash(token)).ifPresent(t -> repo.revogarFamilia(t.getFamilia(), Instant.now()));
	}

	/** Uma vez por dia, apaga tokens vencidos há mais de um dia. */
	@Scheduled(cron = "0 17 4 * * *")
	@Transactional
	public void limparVencidos() {
		int apagados = repo.apagarVencidosAntesDe(Instant.now().minus(Duration.ofDays(1)));
		if (apagados > 0) log.info("{} refresh tokens vencidos apagados", apagados);
	}

	private String criar(UUID usuarioId, UUID familia, Instant agora) {
		byte[] bytes = new byte[32];
		RANDOM.nextBytes(bytes);
		String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
		repo.save(new RefreshToken(usuarioId, familia, hash(token), agora, agora.plus(props.jwt().refreshTtl())));
		return token;
	}

	static String hash(String token) {
		try {
			byte[] digest = MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8));
			return HexFormat.of().formatHex(digest);
		} catch (NoSuchAlgorithmException e) {
			throw new IllegalStateException(e);
		}
	}

	private static ApiException invalida() {
		return new ApiException(HttpStatus.UNAUTHORIZED, SESSAO_INVALIDA, "Sua sessão expirou. Entre de novo.");
	}
}
