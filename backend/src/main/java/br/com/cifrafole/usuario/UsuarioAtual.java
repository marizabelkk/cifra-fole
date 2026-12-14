package br.com.cifrafole.usuario;

import java.util.UUID;

import org.springframework.security.oauth2.jwt.Jwt;

/** Id do usuário logado, tirado do access token. Todo acesso a dados filtra por ele. */
public final class UsuarioAtual {

	private UsuarioAtual() {
	}

	public static UUID id(Jwt jwt) {
		return UUID.fromString(jwt.getSubject());
	}
}
