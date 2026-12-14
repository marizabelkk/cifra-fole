package br.com.cifrafole.importacao;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;

import br.com.cifrafole.acorde.AcordeSabidoDao;
import br.com.cifrafole.common.ApiException;
import br.com.cifrafole.common.Erros;
import br.com.cifrafole.configuracao.ConfiguracaoDao;
import br.com.cifrafole.correcao.CorrecaoDao;
import br.com.cifrafole.correcao.CorrecaoDtos;
import br.com.cifrafole.correcao.CorrecaoDtos.CorrecaoImportada;
import br.com.cifrafole.correcao.FormatoCorrecao;
import br.com.cifrafole.importacao.ImportacaoDtos.Contagem;
import br.com.cifrafole.importacao.ImportacaoDtos.ImportacaoRequest;
import br.com.cifrafole.importacao.ImportacaoDtos.ImportacaoResposta;
import br.com.cifrafole.importacao.ImportacaoDtos.MusicaImportada;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Importa um lote do localStorage. Cada lote é uma transação: ou entra inteiro ou nada.
 * Repetir um lote (inteiro, ou depois de cair no meio) não duplica nada:
 * <ul>
 * <li>músicas: pula as que já têm o mesmo {@code (usuario, origem_id)};</li>
 * <li>correções: fica a mais recente por {@code atualizadaEm};</li>
 * <li>acordes sabidos: junta com os já marcados;</li>
 * <li>configuração: só grava se a conta ainda não tem.</li>
 * </ul>
 * Tudo com {@code INSERT … ON CONFLICT}, então dois envios ao mesmo tempo também não duplicam.
 */
@Service
public class ImportacaoService {

	private static final Pattern INSTRUMENTO = Pattern.compile(CorrecaoDtos.INSTRUMENTO);
	private static final Pattern SIMBOLO = Pattern.compile(CorrecaoDtos.SIMBOLO);

	private final JdbcTemplate jdbc;
	private final CorrecaoDao correcoes;
	private final AcordeSabidoDao acordes;
	private final ConfiguracaoDao configuracoes;

	ImportacaoService(JdbcTemplate jdbc, CorrecaoDao correcoes, AcordeSabidoDao acordes, ConfiguracaoDao configuracoes) {
		this.jdbc = jdbc;
		this.correcoes = correcoes;
		this.acordes = acordes;
		this.configuracoes = configuracoes;
	}

	@Transactional
	public ImportacaoResposta importar(UUID usuarioId, ImportacaoRequest req) {
		Instant agora = Instant.now().truncatedTo(ChronoUnit.MICROS);

		// Confere todas as correções antes de gravar qualquer coisa.
		List<CorrecaoImportada> listaCorrecoes = req.correcoes() == null ? List.of() : req.correcoes();
		List<Map<String, Object>> dadosCorrecoes = new java.util.ArrayList<>();
		for (int i = 0; i < listaCorrecoes.size(); i++) {
			CorrecaoImportada c = listaCorrecoes.get(i);
			String p = "correcoes[" + i + "].";
			if (c.instrumento() == null || !INSTRUMENTO.matcher(c.instrumento()).matches()) {
				throw invalido(p + "instrumento: violao ou sanfona");
			}
			if (c.simbolo() == null || !SIMBOLO.matcher(c.simbolo()).matches()) throw invalido(p + "simbolo: símbolo inválido");
			if (c.atualizadaEm() == null) throw invalido(p + "atualizadaEm: é obrigatório");
			dadosCorrecoes.add(FormatoCorrecao.dados(c.instrumento(), c.entrada(), p));
		}

		int musicasNovas = 0;
		List<MusicaImportada> musicas = req.musicas() == null ? List.of() : req.musicas();
		for (MusicaImportada m : musicas) {
			if (inserirMusica(usuarioId, m, agora)) musicasNovas++;
		}

		int correcoesNovas = 0;
		for (int i = 0; i < listaCorrecoes.size(); i++) {
			CorrecaoImportada c = listaCorrecoes.get(i);
			if (correcoes.importar(usuarioId, c.instrumento(), c.simbolo(), dadosCorrecoes.get(i), c.atualizadaEm())) {
				correcoesNovas++;
			}
		}

		int acordesNovos = 0;
		List<String> listaAcordes = req.acordesSabidos() == null ? List.of() : req.acordesSabidos();
		for (String simbolo : listaAcordes) {
			if (acordes.marcar(usuarioId, simbolo)) acordesNovos++;
		}

		boolean configuracao = req.configuracao() != null && configuracoes.importar(usuarioId, req.configuracao());

		return new ImportacaoResposta(
				new Contagem(musicasNovas, musicas.size() - musicasNovas),
				new Contagem(correcoesNovas, listaCorrecoes.size() - correcoesNovas),
				new Contagem(acordesNovos, listaAcordes.size() - acordesNovos),
				configuracao);
	}

	/** @return true se inseriu; false se a conta já tinha uma música com este origemId */
	private boolean inserirMusica(UUID usuarioId, MusicaImportada m, Instant agora) {
		Instant criada = m.criadoEm() != null ? m.criadoEm() : agora;
		Instant editada = m.atualizadoEm() != null ? m.atualizadoEm() : criada;
		return jdbc.update("""
				insert into musica (id, usuario_id, titulo, artista, estilo, tom_original, texto_cifra, youtube_id,
				  favorita, transposicao, criado_em, atualizado_em, aberta_em, origem_id)
				values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
				on conflict on constraint musica_origem_unica do nothing""",
				UUID.randomUUID(), usuarioId, m.titulo(), m.artista(), m.estilo(), m.tom(), m.texto(), m.youtubeId(),
				m.favorita(), m.transposicao(), hora(criada), hora(editada), hora(m.abertaEm()), m.origemId()) > 0;
	}

	private static Timestamp hora(Instant t) {
		return t == null ? null : Timestamp.from(t.truncatedTo(ChronoUnit.MICROS));
	}

	private static ApiException invalido(String mensagem) {
		return new ApiException(HttpStatus.BAD_REQUEST, Erros.DADOS_INVALIDOS, mensagem);
	}
}
