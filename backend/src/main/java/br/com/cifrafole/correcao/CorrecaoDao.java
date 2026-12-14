package br.com.cifrafole.correcao;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Repository;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/**
 * Tabela {@code correcao_acorde}, por SQL (os dados são JSONB). Toda consulta filtra pelo
 * dono. A resposta é um objeto plano no formato do front: instrumento, simbolo,
 * atualizadaEm e os campos do desenho.
 */
@Repository
public class CorrecaoDao {

	private static final TypeReference<LinkedHashMap<String, Object>> MAPA = new TypeReference<>() {
	};

	private final JdbcTemplate jdbc;
	private final JsonMapper json;

	CorrecaoDao(JdbcTemplate jdbc, JsonMapper json) {
		this.jdbc = jdbc;
		this.json = json;
	}

	private RowMapper<Map<String, Object>> linha() {
		return (rs, n) -> {
			Map<String, Object> c = new LinkedHashMap<>();
			c.put("instrumento", rs.getString("instrumento"));
			c.put("simbolo", rs.getString("simbolo"));
			c.put("atualizadaEm", rs.getTimestamp("atualizada_em").toInstant());
			c.putAll(json.readValue(rs.getString("dados"), MAPA));
			return c;
		};
	}

	public List<Map<String, Object>> listar(UUID usuarioId) {
		return jdbc.query("""
				select instrumento, simbolo, dados::text as dados, atualizada_em from correcao_acorde
				where usuario_id = ? order by instrumento, simbolo collate \"C\"""", linha(), usuarioId);
	}

	public Optional<Map<String, Object>> buscar(UUID usuarioId, String instrumento, String simbolo) {
		return jdbc.query("""
				select instrumento, simbolo, dados::text as dados, atualizada_em from correcao_acorde
				where usuario_id = ? and instrumento = ? and simbolo = ?""", linha(), usuarioId, instrumento, simbolo)
				.stream().findFirst();
	}

	/** Cria ou substitui a correção. */
	public void salvar(UUID usuarioId, String instrumento, String simbolo, Map<String, Object> dados, Instant quando) {
		jdbc.update("""
				insert into correcao_acorde (usuario_id, instrumento, simbolo, dados, atualizada_em)
				values (?, ?, ?, ?::jsonb, ?)
				on conflict (usuario_id, instrumento, simbolo)
				do update set dados = excluded.dados, atualizada_em = excluded.atualizada_em""",
				usuarioId, instrumento, simbolo, json.writeValueAsString(dados), hora(quando));
	}

	/**
	 * Importação: grava se não existe, ou se a importada é mais recente que a guardada.
	 *
	 * @return true se gravou; false se a guardada era a mais recente (ou igual)
	 */
	public boolean importar(UUID usuarioId, String instrumento, String simbolo, Map<String, Object> dados, Instant quando) {
		return jdbc.update("""
				insert into correcao_acorde (usuario_id, instrumento, simbolo, dados, atualizada_em)
				values (?, ?, ?, ?::jsonb, ?)
				on conflict (usuario_id, instrumento, simbolo)
				do update set dados = excluded.dados, atualizada_em = excluded.atualizada_em
				where correcao_acorde.atualizada_em < excluded.atualizada_em""",
				usuarioId, instrumento, simbolo, json.writeValueAsString(dados), hora(quando)) > 0;
	}

	public void apagar(UUID usuarioId, String instrumento, String simbolo) {
		jdbc.update("delete from correcao_acorde where usuario_id = ? and instrumento = ? and simbolo = ?",
				usuarioId, instrumento, simbolo);
	}

	/** O PostgreSQL guarda microssegundos: corta o resto para a resposta bater com o banco. */
	static Timestamp hora(Instant t) {
		return Timestamp.from(t.truncatedTo(ChronoUnit.MICROS));
	}
}
