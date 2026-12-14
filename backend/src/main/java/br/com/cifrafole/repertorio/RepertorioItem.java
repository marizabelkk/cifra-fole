package br.com.cifrafole.repertorio;

import java.io.Serializable;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;
import jakarta.persistence.EmbeddedId;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;

/**
 * Uma música na posição {@code posicao} de um repertório. O {@code tom} é texto livre
 * (o tom em que a música é tocada naquele repertório), guardado sem interpretar.
 * Quando a música é apagada, o banco apaga o item (as posições podem ficar com buracos;
 * a ordem é o que vale).
 */
@Entity
@Table(name = "repertorio_musica")
public class RepertorioItem {

	@Embeddable
	public record Chave(
			@Column(name = "repertorio_id") UUID repertorioId,
			@Column(name = "posicao") int posicao) implements Serializable {
	}

	@EmbeddedId
	private Chave chave;

	@Column(name = "musica_id", nullable = false)
	private UUID musicaId;

	@Column(length = 8)
	private String tom;

	protected RepertorioItem() {
	}

	RepertorioItem(UUID repertorioId, int posicao, UUID musicaId, String tom) {
		this.chave = new Chave(repertorioId, posicao);
		this.musicaId = musicaId;
		this.tom = tom;
	}

	public UUID getRepertorioId() {
		return chave.repertorioId();
	}

	public int getPosicao() {
		return chave.posicao();
	}

	public UUID getMusicaId() {
		return musicaId;
	}

	public String getTom() {
		return tom;
	}
}
