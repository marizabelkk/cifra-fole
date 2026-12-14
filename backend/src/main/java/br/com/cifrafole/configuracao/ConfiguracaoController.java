package br.com.cifrafole.configuracao;

import br.com.cifrafole.usuario.UsuarioAtual;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Preferências do usuário logado. GET responde 204 (sem corpo) quando a conta ainda não
 * tem configuração salva: o front continua com as do navegador.
 */
@RestController
@RequestMapping("/api/configuracoes")
class ConfiguracaoController {

	private final ConfiguracaoDao configuracoes;

	ConfiguracaoController(ConfiguracaoDao configuracoes) {
		this.configuracoes = configuracoes;
	}

	@GetMapping
	ResponseEntity<Configuracao> buscar(@AuthenticationPrincipal Jwt jwt) {
		return configuracoes.buscar(UsuarioAtual.id(jwt))
				.map(ResponseEntity::ok)
				.orElseGet(() -> ResponseEntity.noContent().build());
	}

	@PutMapping
	Configuracao salvar(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody Configuracao c) {
		configuracoes.salvar(UsuarioAtual.id(jwt), c);
		return c;
	}
}
