package br.com.cifrafole.repertorio;

import java.util.List;
import java.util.UUID;

import br.com.cifrafole.repertorio.RepertorioDtos.RepertorioDto;
import br.com.cifrafole.repertorio.RepertorioDtos.RepertorioEntrada;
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
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Repertórios do usuário logado. */
@RestController
@RequestMapping("/api/repertorios")
class RepertorioController {

	private final RepertorioService servico;

	RepertorioController(RepertorioService servico) {
		this.servico = servico;
	}

	@GetMapping
	List<RepertorioDto> listar(@AuthenticationPrincipal Jwt jwt) {
		return servico.listar(UsuarioAtual.id(jwt));
	}

	@PostMapping
	@ResponseStatus(HttpStatus.CREATED)
	RepertorioDto criar(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody RepertorioEntrada entrada) {
		return servico.criar(UsuarioAtual.id(jwt), entrada);
	}

	@GetMapping("/{id}")
	RepertorioDto buscar(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		return servico.buscar(UsuarioAtual.id(jwt), id);
	}

	@PutMapping("/{id}")
	RepertorioDto substituir(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id,
			@Valid @RequestBody RepertorioEntrada entrada) {
		return servico.substituir(UsuarioAtual.id(jwt), id, entrada);
	}

	@DeleteMapping("/{id}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void apagar(@AuthenticationPrincipal Jwt jwt, @PathVariable UUID id) {
		servico.apagar(UsuarioAtual.id(jwt), id);
	}
}
