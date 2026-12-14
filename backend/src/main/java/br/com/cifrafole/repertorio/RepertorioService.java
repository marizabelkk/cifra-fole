package br.com.cifrafole.repertorio;

import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

import br.com.cifrafole.common.ApiException;
import br.com.cifrafole.common.Erros;
import br.com.cifrafole.musica.MusicaRepository;
import br.com.cifrafole.repertorio.RepertorioDtos.ItemDto;
import br.com.cifrafole.repertorio.RepertorioDtos.ItemEntrada;
import br.com.cifrafole.repertorio.RepertorioDtos.RepertorioDto;
import br.com.cifrafole.repertorio.RepertorioDtos.RepertorioEntrada;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Repertórios do usuário logado. Só enxerga os do próprio usuário (os outros respondem
 * 404) e só aceita músicas dele: uma música de outra pessoa é tratada como inexistente.
 */
@Service
public class RepertorioService {

	private final RepertorioRepository repertorios;
	private final RepertorioItemRepository itens;
	private final MusicaRepository musicas;

	RepertorioService(RepertorioRepository repertorios, RepertorioItemRepository itens, MusicaRepository musicas) {
		this.repertorios = repertorios;
		this.itens = itens;
		this.musicas = musicas;
	}

	@Transactional(readOnly = true)
	public List<RepertorioDto> listar(UUID usuarioId) {
		List<Repertorio> lista = repertorios.findByUsuarioIdOrderByNomeAsc(usuarioId);
		Map<UUID, List<ItemDto>> porRepertorio = new LinkedHashMap<>();
		lista.forEach(r -> porRepertorio.put(r.getId(), new ArrayList<>()));
		if (!lista.isEmpty()) {
			itens.itensDe(porRepertorio.keySet())
					.forEach(i -> porRepertorio.get(i.getRepertorioId()).add(ItemDto.de(i)));
		}
		return lista.stream().map(r -> dto(r, porRepertorio.get(r.getId()))).toList();
	}

	@Transactional(readOnly = true)
	public RepertorioDto buscar(UUID usuarioId, UUID id) {
		Repertorio r = doUsuario(usuarioId, id);
		return dto(r, itensDe(r));
	}

	@Transactional
	public RepertorioDto criar(UUID usuarioId, RepertorioEntrada entrada) {
		List<ItemEntrada> lista = entrada.musicas() == null ? List.of() : entrada.musicas();
		conferirMusicas(usuarioId, lista);
		Repertorio r = repertorios.save(new Repertorio(usuarioId, entrada.nome(), Instant.now()));
		gravarItens(r.getId(), lista);
		return dto(r, itensDe(r));
	}

	/** Troca o nome e a lista inteira de músicas (na ordem recebida). */
	@Transactional
	public RepertorioDto substituir(UUID usuarioId, UUID id, RepertorioEntrada entrada) {
		Repertorio r = doUsuario(usuarioId, id);
		if (entrada.musicas() == null) {
			throw new ApiException(HttpStatus.BAD_REQUEST, Erros.DADOS_INVALIDOS, "musicas: é obrigatório");
		}
		conferirMusicas(usuarioId, entrada.musicas());
		r.alterar(entrada.nome(), Instant.now());
		// Grava o nome e apaga os itens antigos no banco antes de gravar os novos.
		itens.apagarItens(r.getId());
		gravarItens(r.getId(), entrada.musicas());
		return dto(r, entrada.musicas().stream().map(i -> new ItemDto(i.musicaId(), i.tom())).toList());
	}

	@Transactional
	public void apagar(UUID usuarioId, UUID id) {
		repertorios.delete(doUsuario(usuarioId, id));
	}

	private Repertorio doUsuario(UUID usuarioId, UUID id) {
		return repertorios.findByIdAndUsuarioId(id, usuarioId)
				.orElseThrow(() -> ApiException.naoEncontrado("Repertório não encontrado."));
	}

	/** Todas as músicas da lista precisam existir e ser do usuário. */
	private void conferirMusicas(UUID usuarioId, List<ItemEntrada> lista) {
		Set<UUID> ids = new HashSet<>();
		lista.forEach(i -> ids.add(i.musicaId()));
		if (!ids.isEmpty() && musicas.countByUsuarioIdAndIdIn(usuarioId, ids) != ids.size()) {
			throw new ApiException(HttpStatus.BAD_REQUEST, Erros.DADOS_INVALIDOS,
					"musicas: alguma música não foi encontrada.");
		}
	}

	private void gravarItens(UUID repertorioId, List<ItemEntrada> lista) {
		List<RepertorioItem> novos = new ArrayList<>();
		for (int p = 0; p < lista.size(); p++) {
			novos.add(new RepertorioItem(repertorioId, p, lista.get(p).musicaId(), lista.get(p).tom()));
		}
		itens.saveAll(novos);
	}

	private List<ItemDto> itensDe(Repertorio r) {
		return itens.itensDe(List.of(r.getId())).stream().map(ItemDto::de).toList();
	}

	private static RepertorioDto dto(Repertorio r, List<ItemDto> lista) {
		return new RepertorioDto(r.getId(), r.getNome(), r.getCriadoEm(), r.getAtualizadoEm(), lista);
	}
}
