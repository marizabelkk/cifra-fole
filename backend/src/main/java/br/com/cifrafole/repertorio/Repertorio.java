package br.com.cifrafole.repertorio;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Repertório (lista ordenada de músicas) de um usuário. Os itens ficam em {@link RepertorioItem}. */
@Entity
@Table(name = "repertorio")
public class Repertorio {

	@Id
	private UUID id;

	@Column(name = "usuario_id", nullable = false, updatable = false)
	private UUID usuarioId;

	@Column(nullable = false, length = 100)
	private String nome;

	@Column(name = "criado_em", nullable = false, updatable = false)
	private Instant criadoEm;

	@Column(name = "atualizado_em", nullable = false)
	private Instant atualizadoEm;

	protected Repertorio() {
	}

	Repertorio(UUID usuarioId, String nome, Instant agora) {
		this.id = UUID.randomUUID();
		this.usuarioId = usuarioId;
		this.nome = nome;
		this.criadoEm = agora.truncatedTo(ChronoUnit.MICROS);
		this.atualizadoEm = this.criadoEm;
	}

	public UUID getId() {
		return id;
	}

	public UUID getUsuarioId() {
		return usuarioId;
	}

	public String getNome() {
		return nome;
	}

	public Instant getCriadoEm() {
		return criadoEm;
	}

	public Instant getAtualizadoEm() {
		return atualizadoEm;
	}

	void alterar(String nome, Instant agora) {
		this.nome = nome;
		this.atualizadoEm = agora.truncatedTo(ChronoUnit.MICROS);
	}
}
