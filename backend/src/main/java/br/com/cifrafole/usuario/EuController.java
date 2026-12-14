package br.com.cifrafole.usuario;

import br.com.cifrafole.common.ApiException;
import br.com.cifrafole.common.Erros;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

/** Quem está logado (o front usa para mostrar o nome e conferir a sessão). */
@RestController
class EuController {

	private final UsuarioRepository usuarios;

	EuController(UsuarioRepository usuarios) {
		this.usuarios = usuarios;
	}

	@GetMapping("/api/eu")
	UsuarioDto eu(@AuthenticationPrincipal Jwt jwt) {
		return usuarios.findById(UsuarioAtual.id(jwt)).map(UsuarioDto::de)
				// Token válido de uma conta que não existe mais.
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, Erros.NAO_AUTENTICADO,
						"Entre na sua conta para continuar."));
	}
}
