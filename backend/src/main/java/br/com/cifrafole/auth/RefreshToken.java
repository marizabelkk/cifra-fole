package br.com.cifrafole.auth;

import java.time.Instant;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Um refresh token emitido (só o hash). Ver V2__refresh_token.sql. */
@Entity
@Table(name = "refresh_token")
public class RefreshToken {

	@Id
	private UUID id;

	@Column(name = "usuario_id", nullable = false)
	private UUID usuarioId;

	@Column(nullable = false)
	private UUID familia;

	@Column(name = "token_hash", nullable = false, length = 64, unique = true)
	private String tokenHash;

	@Column(name = "criado_em", nullable = false)
	private Instant criadoEm;

	@Column(name = "expira_em", nullable = false)
	private Instant expiraEm;

	@Column(name = "usado_em")
	private Instant usadoEm;

	@Column(name = "revogado_em")
	private Instant revogadoEm;

	protected RefreshToken() {
	}

	RefreshToken(UUID usuarioId, UUID familia, String tokenHash, Instant agora, Instant expiraEm) {
		this.id = UUID.randomUUID();
		this.usuarioId = usuarioId;
		this.familia = familia;
		this.tokenHash = tokenHash;
		this.criadoEm = agora;
		this.expiraEm = expiraEm;
	}

	boolean usado() {
		return usadoEm != null;
	}

	boolean valido(Instant agora) {
		return revogadoEm == null && usadoEm == null && agora.isBefore(expiraEm);
	}

	void marcarUsado(Instant agora) {
		this.usadoEm = agora;
	}

	UUID getUsuarioId() {
		return usuarioId;
	}

	UUID getFamilia() {
		return familia;
	}
}
