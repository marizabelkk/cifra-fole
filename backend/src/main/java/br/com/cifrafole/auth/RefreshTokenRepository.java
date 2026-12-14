package br.com.cifrafole.auth;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

interface RefreshTokenRepository extends JpaRepository<RefreshToken, UUID> {

	/** Com trava de linha: duas renovações simultâneas do mesmo token não passam as duas. */
	@Lock(LockModeType.PESSIMISTIC_WRITE)
	Optional<RefreshToken> findByTokenHash(String tokenHash);

	@Modifying
	@Query("update RefreshToken t set t.revogadoEm = :agora where t.familia = :familia and t.revogadoEm is null")
	int revogarFamilia(@Param("familia") UUID familia, @Param("agora") Instant agora);

	@Modifying
	@Query("delete from RefreshToken t where t.expiraEm < :limite")
	int apagarVencidosAntesDe(@Param("limite") Instant limite);
}
