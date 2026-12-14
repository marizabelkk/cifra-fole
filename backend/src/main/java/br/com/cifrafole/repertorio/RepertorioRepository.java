package br.com.cifrafole.repertorio;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

/** Toda busca filtra pelo dono: repertório de outro usuário é tratado como inexistente. */
interface RepertorioRepository extends JpaRepository<Repertorio, UUID> {

	List<Repertorio> findByUsuarioIdOrderByNomeAsc(UUID usuarioId);

	Optional<Repertorio> findByIdAndUsuarioId(UUID id, UUID usuarioId);
}
