package br.com.cifrafole.musica;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

/** Toda busca filtra pelo dono: música de outro usuário é tratada como inexistente. */
public interface MusicaRepository extends JpaRepository<Musica, UUID> {

	List<Musica> findByUsuarioId(UUID usuarioId);

	Optional<Musica> findByIdAndUsuarioId(UUID id, UUID usuarioId);

	/** Quantas destas músicas são do usuário (para validar os itens de um repertório). */
	long countByUsuarioIdAndIdIn(UUID usuarioId, Collection<UUID> ids);
}
