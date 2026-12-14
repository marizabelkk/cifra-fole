package br.com.cifrafole.usuario;

import java.util.UUID;

/** Dados públicos da conta (nunca o hash da senha). */
public record UsuarioDto(UUID id, String nome, String email) {

	public static UsuarioDto de(Usuario u) {
		return new UsuarioDto(u.getId(), u.getNome(), u.getEmail());
	}
}
