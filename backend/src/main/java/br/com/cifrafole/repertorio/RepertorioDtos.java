package br.com.cifrafole.repertorio;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** JSON dos repertórios. */
public final class RepertorioDtos {

	/** Músicas por repertório (bem acima de um show; protege o servidor). */
	public static final int MAX_MUSICAS = 500;

	private RepertorioDtos() {
	}

	/** Uma música do repertório, na ordem. {@code tom} nulo = tocar no tom da música. */
	public record ItemDto(UUID musicaId, String tom) {

		static ItemDto de(RepertorioItem i) {
			return new ItemDto(i.getMusicaId(), i.getTom());
		}
	}

	public record RepertorioDto(UUID id, String nome, Instant criadoEm, Instant atualizadoEm, List<ItemDto> musicas) {
	}

	public record ItemEntrada(
			@NotNull(message = "é obrigatório") UUID musicaId,
			@Size(max = 8, message = "até 8 caracteres") String tom) {

		public ItemEntrada {
			tom = tom == null || tom.isBlank() ? null : tom.strip();
		}
	}

	/**
	 * POST e PUT. No PUT, {@code musicas} é a lista inteira, já na ordem, e é obrigatória
	 * (para uma troca de nome não apagar a lista por engano). No POST pode faltar.
	 */
	public record RepertorioEntrada(
			@NotBlank(message = "é obrigatório") @Size(max = 100, message = "até 100 caracteres") String nome,
			@Size(max = MAX_MUSICAS, message = "até " + MAX_MUSICAS + " músicas") List<@Valid @NotNull(message = "é obrigatório") ItemEntrada> musicas) {

		public RepertorioEntrada {
			nome = nome == null ? null : nome.strip();
		}
	}
}
