package br.com.cifrafole.auth;

import br.com.cifrafole.auth.AuthDtos.AuthResponse;
import br.com.cifrafole.auth.AuthDtos.CadastroRequest;
import br.com.cifrafole.auth.AuthDtos.LoginRequest;
import br.com.cifrafole.auth.AuthDtos.RefreshRequest;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Rotas públicas de conta. Todas recebem e devolvem JSON. */
@RestController
@RequestMapping("/api/auth")
class AuthController {

	private final AuthService auth;
	private final LimiteTentativas limite;

	AuthController(AuthService auth, LimiteTentativas limite) {
		this.auth = auth;
		this.limite = limite;
	}

	// O limite é checado antes do BCrypt: tentativa barrada não gasta CPU.

	@PostMapping("/cadastro")
	@ResponseStatus(HttpStatus.CREATED)
	AuthResponse cadastro(@Valid @RequestBody CadastroRequest req, HttpServletRequest http) {
		limite.registrar("cadastro", req.email(), http.getRemoteAddr());
		return auth.cadastrar(req);
	}

	@PostMapping("/login")
	AuthResponse login(@Valid @RequestBody LoginRequest req, HttpServletRequest http) {
		limite.registrar("login", req.email(), http.getRemoteAddr());
		return auth.entrar(req);
	}

	@PostMapping("/renovar")
	AuthResponse renovar(@Valid @RequestBody RefreshRequest req) {
		return auth.renovar(req.refreshToken());
	}

	@PostMapping("/sair")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void sair(@Valid @RequestBody RefreshRequest req) {
		auth.sair(req.refreshToken());
	}
}
