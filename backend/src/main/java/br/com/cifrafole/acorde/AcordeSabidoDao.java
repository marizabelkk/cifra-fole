package br.com.cifrafole.acorde;

import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Tabela {@code acorde_sabido}: os acordes que a pessoa marcou como "Já sei". */
@Repository
public class AcordeSabidoDao {

	private final JdbcTemplate jdbc;

	AcordeSabidoDao(JdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	public List<String> listar(UUID usuarioId) {
		return jdbc.queryForList("select simbolo from acorde_sabido where usuario_id = ? order by simbolo collate \"C\"",
				String.class, usuarioId);
	}

	/** @return true se marcou agora; false se já estava marcado */
	public boolean marcar(UUID usuarioId, String simbolo) {
		return jdbc.update("""
				insert into acorde_sabido (usuario_id, simbolo) values (?, ?)
				on conflict (usuario_id, simbolo) do nothing""", usuarioId, simbolo) > 0;
	}

	public void desmarcar(UUID usuarioId, String simbolo) {
		jdbc.update("delete from acorde_sabido where usuario_id = ? and simbolo = ?", usuarioId, simbolo);
	}
}
