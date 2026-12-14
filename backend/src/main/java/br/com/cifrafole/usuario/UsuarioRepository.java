package br.com.cifrafole.usuario;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;

public interface UsuarioRepository extends JpaRepository<Usuario, UUID> {

	/** O e-mail deve vir já normalizado (minúsculas, sem espaços nas pontas). */
	Optional<Usuario> findByEmail(String email);

	boolean existsByEmail(String email);
}
