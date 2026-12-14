package br.com.cifrafole.configuracao;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

/** Tabela {@code configuracao}: uma linha por usuário. */
@Repository
public class ConfiguracaoDao {

	private static final String INSERIR = """
			insert into configuracao (usuario_id, instrumento, baixos, tema, tamanho_letra, acompanhar, velocidade, atualizada_em)
			values (?, ?, ?, ?, ?, ?, ?, ?)
			on conflict (usuario_id) do""";

	private final JdbcTemplate jdbc;

	ConfiguracaoDao(JdbcTemplate jdbc) {
		this.jdbc = jdbc;
	}

	public Optional<Configuracao> buscar(UUID usuarioId) {
		return jdbc.query("""
				select instrumento, baixos, tema, tamanho_letra, acompanhar, velocidade
				from configuracao where usuario_id = ?""",
				(rs, n) -> new Configuracao(rs.getString("instrumento"), rs.getInt("baixos"), rs.getString("tema"),
						rs.getInt("tamanho_letra"), rs.getBoolean("acompanhar"), rs.getInt("velocidade")),
				usuarioId).stream().findFirst();
	}

	public void salvar(UUID usuarioId, Configuracao c) {
		jdbc.update(INSERIR + " " + """
				update set instrumento = excluded.instrumento, baixos = excluded.baixos, tema = excluded.tema,
				   tamanho_letra = excluded.tamanho_letra, acompanhar = excluded.acompanhar,
				   velocidade = excluded.velocidade, atualizada_em = excluded.atualizada_em""",
				parametros(usuarioId, c));
	}

	/** Importação: só grava se a conta ainda não tem configuração. @return true se gravou */
	public boolean importar(UUID usuarioId, Configuracao c) {
		return jdbc.update(INSERIR + " nothing", parametros(usuarioId, c)) > 0;
	}

	private static Object[] parametros(UUID usuarioId, Configuracao c) {
		return new Object[] { usuarioId, c.instrumento(), c.baixos(), c.tema(), c.tamanhoLetra(), c.acompanhar(),
				c.velocidade(), Timestamp.from(Instant.now()) };
	}
}
