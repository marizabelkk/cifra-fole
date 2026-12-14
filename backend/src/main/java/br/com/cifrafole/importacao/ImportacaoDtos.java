package br.com.cifrafole.importacao;

import java.time.Instant;
import java.util.List;

import br.com.cifrafole.common.TamanhoUtf8;
import br.com.cifrafole.configuracao.Configuracao;
import br.com.cifrafole.correcao.CorrecaoDtos;
import br.com.cifrafole.correcao.CorrecaoDtos.CorrecaoImportada;
import br.com.cifrafole.musica.MusicaDtos;
import com.fasterxml.jackson.annotation.JsonAlias;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/** JSON de POST /api/importar. */
public final class ImportacaoDtos {

	/** Músicas por lote: 50 × 50 KB cabem no limite de 3 MB do endpoint. */
	public static final int MUSICAS_POR_LOTE = 50;
	public static final int MAX_CORRECOES = 2000;
	public static final int MAX_ACORDES = 2000;

	private ImportacaoDtos() {
	}

	/**
	 * Uma música do localStorage, como o {@code Song} do front. O {@code id} local vira
	 * {@code origemId}: é ele que impede duplicar quando o lote é reenviado.
	 */
	public record MusicaImportada(
			@JsonAlias("id") @NotBlank(message = "é obrigatório") @Size(max = 100, message = "até 100 caracteres") String origemId,
			@NotBlank(message = "é obrigatório") @Size(max = 200, message = "até 200 caracteres") String titulo,
			@Size(max = 200, message = "até 200 caracteres") String artista,
			@Size(max = 50, message = "até 50 caracteres") String estilo,
			@Size(max = 8, message = "até 8 caracteres") String tom,
			@NotNull(message = "é obrigatório") @TamanhoUtf8(max = MusicaDtos.TEXTO_MAX_BYTES, message = "até 50 KB") String texto,
			@Pattern(regexp = "^[A-Za-z0-9_-]{11}$", message = "ID de vídeo do YouTube inválido") String youtubeId,
			Boolean favorita,
			@Min(value = -11, message = "de -11 a 11") @Max(value = 11, message = "de -11 a 11") Integer transposicao,
			Instant criadoEm,
			Instant atualizadoEm,
			Instant abertaEm) {

		public MusicaImportada {
			titulo = titulo == null ? null : titulo.strip();
			artista = artista == null ? "" : artista.strip();
			estilo = estilo == null ? "" : estilo.strip();
			tom = tom == null ? "" : tom.strip();
			favorita = Boolean.TRUE.equals(favorita);
			transposicao = transposicao == null ? 0 : transposicao;
		}
	}

	/**
	 * Um lote. Todos os campos são opcionais: o front manda correções, acordes sabidos e
	 * configuração no primeiro lote e as músicas de 50 em 50. Reenviar um lote, inteiro ou
	 * em parte, não duplica nada.
	 */
	public record ImportacaoRequest(
			@Size(max = MUSICAS_POR_LOTE, message = "até " + MUSICAS_POR_LOTE + " músicas por lote")
			List<@Valid @NotNull(message = "é obrigatório") MusicaImportada> musicas,
			@Size(max = MAX_CORRECOES, message = "até " + MAX_CORRECOES + " correções")
			List<@NotNull(message = "é obrigatório") CorrecaoImportada> correcoes,
			@Size(max = MAX_ACORDES, message = "até " + MAX_ACORDES + " acordes")
			List<@NotNull(message = "é obrigatório") @Pattern(regexp = CorrecaoDtos.SIMBOLO, message = "símbolo inválido") String> acordesSabidos,
			@Valid Configuracao configuracao) {
	}

	public record Contagem(int importados, int pulados) {
	}

	/**
	 * Resultado do lote. "pulados": músicas que já existiam (mesmo origemId), correções em
	 * que a guardada era a mais recente, acordes já marcados.
	 */
	public record ImportacaoResposta(
			Contagem musicas,
			Contagem correcoes,
			Contagem acordesSabidos,
			boolean configuracaoImportada) {
	}
}
