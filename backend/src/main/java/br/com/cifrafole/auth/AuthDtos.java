package br.com.cifrafole.auth;

import java.time.Instant;

import br.com.cifrafole.usuario.UsuarioDto;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Corpos de requisição e resposta de /api/auth. */
public final class AuthDtos {

	private AuthDtos() {
	}

	public record CadastroRequest(
			@NotBlank(message = "é obrigatório") @Size(max = 100, message = "até 100 caracteres") String nome,
			@NotBlank(message = "é obrigatório") @Email(message = "não é um e-mail válido")
			@Size(max = 254, message = "até 254 caracteres") String email,
			// O limite do BCrypt é 72 bytes; o serviço confere em bytes (acentos ocupam mais).
			@NotNull(message = "é obrigatória") @Size(min = 8, max = 72, message = "deve ter de 8 a 72 caracteres") String senha) {

		/** Tira espaços das pontas antes de validar (o teclado do celular costuma pôr um no fim). */
		public CadastroRequest {
			nome = semEspacosNasPontas(nome);
			email = semEspacosNasPontas(email);
		}
	}

	public record LoginRequest(
			@NotBlank(message = "é obrigatório") @Size(max = 254, message = "até 254 caracteres") String email,
			@NotBlank(message = "é obrigatória") @Size(max = 200, message = "grande demais") String senha) {

		public LoginRequest {
			email = semEspacosNasPontas(email);
		}
	}

	/** A senha nunca é alterada: espaços nela são parte da senha. */
	private static String semEspacosNasPontas(String s) {
		return s == null ? null : s.strip();
	}

	public record RefreshRequest(
			@NotBlank(message = "é obrigatório") @Size(max = 200, message = "inválido") String refreshToken) {
	}

	/**
	 * @param token        access token (JWT), para o cabeçalho {@code Authorization: Bearer}
	 * @param expiraEm     quando o access token vence
	 * @param refreshToken para pedir um par novo em /api/auth/renovar
	 */
	public record AuthResponse(String token, Instant expiraEm, String refreshToken, UsuarioDto usuario) {
	}
}
