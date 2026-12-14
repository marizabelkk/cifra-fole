package br.com.cifrafole.musica;

import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/** Música de um usuário. O texto da cifra é guardado como veio, sem interpretar. */
@Entity
@Table(name = "musica")
public class Musica {

	@Id
	private UUID id;

	@Column(name = "usuario_id", nullable = false, updatable = false)
	private UUID usuarioId;

	@Column(nullable = false, length = 200)
	private String titulo;

	@Column(nullable = false, length = 200)
	private String artista;

	@Column(nullable = false, length = 50)
	private String estilo;

	@Column(name = "tom_original", nullable = false, length = 8)
	private String tom;

	@Column(name = "texto_cifra", nullable = false, columnDefinition = "text")
	private String texto;

	@Column(name = "youtube_id", length = 11)
	private String youtubeId;

	@Column(nullable = false)
	private boolean favorita;

	@Column(nullable = false)
	private short transposicao;

	@Column(name = "criado_em", nullable = false, updatable = false)
	private Instant criadoEm;

	@Column(name = "atualizado_em", nullable = false)
	private Instant atualizadoEm;

	@Column(name = "aberta_em")
	private Instant abertaEm;

	@Column(name = "origem_id", length = 100, updatable = false)
	private String origemId;

	protected Musica() {
	}

	Musica(UUID usuarioId, Instant agora) {
		this.id = UUID.randomUUID();
		this.usuarioId = usuarioId;
		this.criadoEm = microssegundos(agora);
		this.atualizadoEm = this.criadoEm;
	}

	/** O PostgreSQL guarda microssegundos: corta o resto para a resposta bater com o banco. */
	static Instant microssegundos(Instant t) {
		return t == null ? null : t.truncatedTo(ChronoUnit.MICROS);
	}

	public UUID getId() {
		return id;
	}

	public UUID getUsuarioId() {
		return usuarioId;
	}

	public String getTitulo() {
		return titulo;
	}

	void setTitulo(String titulo) {
		this.titulo = titulo;
	}

	public String getArtista() {
		return artista;
	}

	void setArtista(String artista) {
		this.artista = artista;
	}

	public String getEstilo() {
		return estilo;
	}

	void setEstilo(String estilo) {
		this.estilo = estilo;
	}

	public String getTom() {
		return tom;
	}

	void setTom(String tom) {
		this.tom = tom;
	}

	public String getTexto() {
		return texto;
	}

	void setTexto(String texto) {
		this.texto = texto;
	}

	public String getYoutubeId() {
		return youtubeId;
	}

	void setYoutubeId(String youtubeId) {
		this.youtubeId = youtubeId;
	}

	public boolean isFavorita() {
		return favorita;
	}

	void setFavorita(boolean favorita) {
		this.favorita = favorita;
	}

	public int getTransposicao() {
		return transposicao;
	}

	void setTransposicao(int transposicao) {
		this.transposicao = (short) transposicao;
	}

	public Instant getCriadoEm() {
		return criadoEm;
	}

	public Instant getAtualizadoEm() {
		return atualizadoEm;
	}

	void setAtualizadoEm(Instant atualizadoEm) {
		this.atualizadoEm = microssegundos(atualizadoEm);
	}

	public Instant getAbertaEm() {
		return abertaEm;
	}

	void setAbertaEm(Instant abertaEm) {
		this.abertaEm = microssegundos(abertaEm);
	}
}
