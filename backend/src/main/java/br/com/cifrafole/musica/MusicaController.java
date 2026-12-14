package br.com.cifrafole.musica;

import java.util.List;
import java.util.UUID;

import br.com.cifrafole.musica.MusicaDtos.MusicaAlteracao;
import br.com.cifrafole.musica.MusicaDtos.MusicaDto;
import br.com.cifrafole.musica.MusicaDtos.MusicaNova;
import br.com.cifrafole.usuario.UsuarioAtual;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Músicas do usuário logado. */
@RestController
@RequestMapping("/api/musicas")
class MusicaController {

	private final MusicaService servico;

	MusicaController(MusicaService servico) {
		this.servico = servico;
	}

	@GetMapping
	List<MusicaDto> listar(@AuthenticationPrincipal Jwt jwt,
			@RequestParam(required = false) String busca,
			@RequestParam(required = false) String estilo) {
		return servico.listar(UsuarioAtual.id(jwt), busca, estilo);
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	MusicaDto criar(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody MusicaNova nova) {
		return servico.criar(UsuarioAtual.id(jwt), nova);
	}

	@GetMapping("/{id}")
	MusicaDto buscar(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		return servico.buscar(UsuarioAtual.id(jwt), id);
	}

	@PutMapping("/{id}")
	MusicaDto alterar(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
			@Valid @RequestBody MusicaAlteracao alteracao) {
		return servico.alterar(UsuarioAtual.id(jwt), id, alteracao);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void apagar(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		servico.apagar(UsuarioAtual.id(jwt), id);
	}
}
