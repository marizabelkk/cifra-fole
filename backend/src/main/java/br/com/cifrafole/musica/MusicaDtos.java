package br.com.cifrafole.musica;

import java.time.Instant;
import java.util.HashSet;
import java.util.Set;
import java.util.UUID;

import br.com.cifrafole.common.TamanhoUtf8;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * JSON das músicas, com os mesmos nomes do {@code Song} do front (titulo, tom, texto,
 * youtubeId, transposicao, abertaEm…).
 */
public final class MusicaDtos {

	/** 50 KB: o limite do texto da cifra, em bytes UTF-8. */
	public static final int TEXTO_MAX_BYTES = 50 * 1024;
	static final String YOUTUBE_ID = "^[A-Za-z0-9_-]{11}$";

	private MusicaDtos() {
	}

	public record MusicaDto(
			UUID id,
			String titulo,
			String artista,
			String estilo,
			String tom,
			String texto,
			boolean favorita,
			int transposicao,
			Instant criadoEm,
			Instant atualizadoEm,
			Instant abertaEm,
			String youtubeId) {

		static MusicaDto de(Musica m) {
			return new MusicaDto(m.getId(), m.getTitulo(), m.getArtista(), m.getEstilo(), m.getTom(), m.getTexto(),
					m.isFavorita(), m.getTransposicao(), m.getCriadoEm(), m.getAtualizadoEm(), m.getAbertaEm(),
					m.getYoutubeId());
		}
	}

	/** POST /api/musicas. Só título e texto são obrigatórios. */
	public record MusicaNova(
			@NotBlank(message = "é obrigatório") @Size(max = 200, message = "até 200 caracteres") String titulo,
			@Size(max = 200, message = "até 200 caracteres") String artista,
			@Size(max = 50, message = "até 50 caracteres") String estilo,
			@Size(max = 8, message = "até 8 caracteres") String tom,
			@NotNull(message = "é obrigatório") @TamanhoUtf8(max = TEXTO_MAX_BYTES, message = "até 50 KB") String texto,
			@Pattern(regexp = YOUTUBE_ID, message = "ID de vídeo do YouTube inválido") String youtubeId,
			Boolean favorita,
			@Min(value = -11, message = "de -11 a 11") @Max(value = 11, message = "de -11 a 11") Integer transposicao,
			Instant abertaEm) {

		public MusicaNova {
			titulo = titulo == null ? null : titulo.strip();
			artista = artista == null ? "" : artista.strip();
			estilo = estilo == null ? "" : estilo.strip();
			tom = tom == null ? "" : tom.strip();
		}
	}

	/**
	 * PUT /api/musicas/{id}: alteração parcial, como o {@code atualizar} do front. Só os
	 * campos enviados mudam; {@code youtubeId: null} tira o vídeo. Por isso é uma classe
	 * que lembra quais campos vieram, e não um record.
	 */
	public static final class MusicaAlteracao {

		private final Set<String> enviados = new HashSet<>();

		@Size(max = 200, message = "até 200 caracteres")
		private String titulo;
		@Size(max = 200, message = "até 200 caracteres")
		private String artista;
		@Size(max = 50, message = "até 50 caracteres")
		private String estilo;
		@Size(max = 8, message = "até 8 caracteres")
		private String tom;
		@TamanhoUtf8(max = TEXTO_MAX_BYTES, message = "até 50 KB")
		private String texto;
		@Pattern(regexp = YOUTUBE_ID, message = "ID de vídeo do YouTube inválido")
		private String youtubeId;
		private Boolean favorita;
		@Min(value = -11, message = "de -11 a 11")
		@Max(value = 11, message = "de -11 a 11")
		private Integer transposicao;
		private Instant abertaEm;

		boolean veio(String campo) {
			return enviados.contains(campo);
		}

		public String getTitulo() {
			return titulo;
		}

		public void setTitulo(String titulo) {
			enviados.add("titulo");
			this.titulo = titulo == null ? null : titulo.strip();
		}

		public String getArtista() {
			return artista;
		}

		public void setArtista(String artista) {
			enviados.add("artista");
			this.artista = artista == null ? null : artista.strip();
		}

		public String getEstilo() {
			return estilo;
		}

		public void setEstilo(String estilo) {
			enviados.add("estilo");
			this.estilo = estilo == null ? null : estilo.strip();
		}

		public String getTom() {
			return tom;
		}

		public void setTom(String tom) {
			enviados.add("tom");
			this.tom = tom == null ? null : tom.strip();
		}

		public String getTexto() {
			return texto;
		}

		public void setTexto(String texto) {
			enviados.add("texto");
			this.texto = texto;
		}

		public String getYoutubeId() {
			return youtubeId;
		}

		public void setYoutubeId(String youtubeId) {
			enviados.add("youtubeId");
			this.youtubeId = youtubeId;
		}

		public Boolean getFavorita() {
			return favorita;
		}

		public void setFavorita(Boolean favorita) {
			enviados.add("favorita");
			this.favorita = favorita;
		}

		public Integer getTransposicao() {
			return transposicao;
		}

		public void setTransposicao(Integer transposicao) {
			enviados.add("transposicao");
			this.transposicao = transposicao;
		}

		public Instant getAbertaEm() {
			return abertaEm;
		}

		public void setAbertaEm(Instant abertaEm) {
			enviados.add("abertaEm");
			this.abertaEm = abertaEm;
		}
	}
}
