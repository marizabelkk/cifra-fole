package br.com.cifrafole.musica;

import java.text.Normalizer;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.UUID;

import br.com.cifrafole.common.ApiException;
import br.com.cifrafole.common.Erros;
import br.com.cifrafole.musica.MusicaDtos.MusicaAlteracao;
import br.com.cifrafole.musica.MusicaDtos.MusicaDto;
import br.com.cifrafole.musica.MusicaDtos.MusicaNova;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Músicas do usuário logado. Toda operação recebe o id do dono e só enxerga as músicas
 * dele: a de outro usuário responde 404, igual a uma que não existe.
 */
@Service
public class MusicaService {

	/** Campos cuja mudança conta como edição (atualizadoEm muda), como no front. */
	private static final List<String> CONTEUDO = List.of("titulo", "artista", "estilo", "tom", "texto", "youtubeId");

	private final MusicaRepository musicas;

	MusicaService(MusicaRepository musicas) {
		this.musicas = musicas;
	}

	/**
	 * Lista as músicas, das abertas ou editadas mais recentemente para as mais antigas
	 * (mesma ordem do front). {@code busca} procura no título e no artista, sem diferenciar
	 * maiúsculas nem acentos; {@code estilo} filtra pelo estilo exato.
	 */
	@Transactional(readOnly = true)
	public List<MusicaDto> listar(UUID usuarioId, String busca, String estilo) {
		String q = busca == null ? "" : semAcentos(busca.strip());
		String e = estilo == null ? "" : estilo.strip();
		return musicas.findByUsuarioId(usuarioId).stream()
				.filter(m -> q.isEmpty() || semAcentos(m.getTitulo() + " " + m.getArtista()).contains(q))
				.filter(m -> e.isEmpty() || m.getEstilo().equalsIgnoreCase(e))
				.sorted(Comparator.comparing(MusicaService::recente).reversed())
				.map(MusicaDto::de)
				.toList();
	}

	@Transactional(readOnly = true)
	public MusicaDto buscar(UUID usuarioId, UUID id) {
		return MusicaDto.de(daUsuario(usuarioId, id));
	}

	@Transactional
	public MusicaDto criar(UUID usuarioId, MusicaNova nova) {
		Musica m = new Musica(usuarioId, Instant.now());
		m.setTitulo(nova.titulo());
		m.setArtista(nova.artista());
		m.setEstilo(nova.estilo());
		m.setTom(nova.tom());
		m.setTexto(nova.texto());
		m.setYoutubeId(nova.youtubeId());
		m.setFavorita(Boolean.TRUE.equals(nova.favorita()));
		m.setTransposicao(nova.transposicao() == null ? 0 : nova.transposicao());
		m.setAbertaEm(nova.abertaEm());
		return MusicaDto.de(musicas.save(m));
	}

	@Transactional
	public MusicaDto alterar(UUID usuarioId, UUID id, MusicaAlteracao a) {
		Musica m = daUsuario(usuarioId, id);
		if (a.veio("titulo")) {
			if (a.getTitulo() == null || a.getTitulo().isBlank()) throw invalido("titulo: é obrigatório");
			m.setTitulo(a.getTitulo());
		}
		if (a.veio("artista")) m.setArtista(a.getArtista() == null ? "" : a.getArtista());
		if (a.veio("estilo")) m.setEstilo(a.getEstilo() == null ? "" : a.getEstilo());
		if (a.veio("tom")) m.setTom(a.getTom() == null ? "" : a.getTom());
		if (a.veio("texto")) {
			if (a.getTexto() == null) throw invalido("texto: é obrigatório");
			m.setTexto(a.getTexto());
		}
		if (a.veio("youtubeId")) m.setYoutubeId(a.getYoutubeId());
		if (a.veio("favorita")) {
			if (a.getFavorita() == null) throw invalido("favorita: não pode ser nulo");
			m.setFavorita(a.getFavorita());
		}
		if (a.veio("transposicao")) {
			if (a.getTransposicao() == null) throw invalido("transposicao: não pode ser nulo");
			m.setTransposicao(a.getTransposicao());
		}
		if (a.veio("abertaEm")) m.setAbertaEm(a.getAbertaEm());
		if (CONTEUDO.stream().anyMatch(a::veio)) m.setAtualizadoEm(Instant.now());
		return MusicaDto.de(m);
	}

	@Transactional
	public void apagar(UUID usuarioId, UUID id) {
		musicas.delete(daUsuario(usuarioId, id));
	}

	private Musica daUsuario(UUID usuarioId, UUID id) {
		return musicas.findByIdAndUsuarioId(id, usuarioId)
				.orElseThrow(() -> ApiException.naoEncontrado("Música não encontrada."));
	}

	private static Instant recente(Musica m) {
		return m.getAbertaEm() != null ? m.getAbertaEm() : m.getAtualizadoEm();
	}

	private static String semAcentos(String s) {
		return Normalizer.normalize(s, Normalizer.Form.NFD).replaceAll("\\p{M}", "").toLowerCase(Locale.ROOT);
	}

	private static ApiException invalido(String mensagem) {
		return new ApiException(HttpStatus.BAD_REQUEST, Erros.DADOS_INVALIDOS, mensagem);
	}
}
