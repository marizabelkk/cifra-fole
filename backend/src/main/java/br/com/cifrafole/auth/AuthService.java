package br.com.cifrafole.auth;

import java.nio.charset.StandardCharsets;
import java.util.Locale;

import br.com.cifrafole.auth.AuthDtos.AuthResponse;
import br.com.cifrafole.auth.AuthDtos.CadastroRequest;
import br.com.cifrafole.auth.AuthDtos.LoginRequest;
import br.com.cifrafole.common.ApiException;
import br.com.cifrafole.common.Erros;
import br.com.cifrafole.usuario.Usuario;
import br.com.cifrafole.usuario.UsuarioDto;
import br.com.cifrafole.usuario.UsuarioRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Cadastro, login e renovação. Os tokens saem sempre em par (access + refresh). */
@Service
public class AuthService {

	static final String EMAIL_EM_USO = "email_em_uso";
	static final String CREDENCIAIS_INVALIDAS = "credenciais_invalidas";

	private final UsuarioRepository usuarios;
	private final PasswordEncoder senhas;
	private final TokenService tokens;
	private final RefreshTokenService refreshTokens;
	/** Hash de uma senha qualquer: o login confere contra ele quando o e-mail não existe,
	 *  para o tempo de resposta não revelar quais e-mails têm conta. */
	private final String hashFalso;

	AuthService(UsuarioRepository usuarios, PasswordEncoder senhas, TokenService tokens,
			RefreshTokenService refreshTokens) {
		this.usuarios = usuarios;
		this.senhas = senhas;
		this.tokens = tokens;
		this.refreshTokens = refreshTokens;
		this.hashFalso = senhas.encode("senha-que-nao-existe-" + System.nanoTime());
	}

	@Transactional
	public AuthResponse cadastrar(CadastroRequest req) {
		if (req.senha().getBytes(StandardCharsets.UTF_8).length > 72) {
			throw new ApiException(HttpStatus.BAD_REQUEST, Erros.DADOS_INVALIDOS,
					"senha: grande demais (use menos caracteres acentuados ou especiais)");
		}
		String email = normalizarEmail(req.email());
		if (usuarios.existsByEmail(email)) throw emailEmUso();
		Usuario usuario;
		try {
			usuario = usuarios.saveAndFlush(new Usuario(req.nome().strip(), email, senhas.encode(req.senha())));
		} catch (DataIntegrityViolationException e) {
			// Dois cadastros com o mesmo e-mail ao mesmo tempo.
			throw emailEmUso();
		}
		return emitirPar(usuario);
	}

	@Transactional
	public AuthResponse entrar(LoginRequest req) {
		Usuario usuario = usuarios.findByEmail(normalizarEmail(req.email())).orElse(null);
		boolean confere = senhas.matches(req.senha(), usuario != null ? usuario.getSenhaHash() : hashFalso);
		if (usuario == null || !confere) {
			throw new ApiException(HttpStatus.UNAUTHORIZED, CREDENCIAIS_INVALIDAS, "E-mail ou senha incorretos.");
		}
		return emitirPar(usuario);
	}

	@Transactional(noRollbackFor = ApiException.class)
	public AuthResponse renovar(String refreshToken) {
		RefreshTokenService.Renovado renovado = refreshTokens.renovar(refreshToken);
		Usuario usuario = usuarios.findById(renovado.usuarioId())
				.orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, RefreshTokenService.SESSAO_INVALIDA,
						"Sua sessão expirou. Entre de novo."));
		TokenService.AccessToken access = tokens.emitir(usuario.getId());
		return new AuthResponse(access.valor(), access.expiraEm(), renovado.refreshToken(), UsuarioDto.de(usuario));
	}

	public void sair(String refreshToken) {
		refreshTokens.revogar(refreshToken);
	}

	private AuthResponse emitirPar(Usuario usuario) {
		TokenService.AccessToken access = tokens.emitir(usuario.getId());
		String refresh = refreshTokens.emitir(usuario.getId());
		return new AuthResponse(access.valor(), access.expiraEm(), refresh, UsuarioDto.de(usuario));
	}

	static String normalizarEmail(String email) {
		return email.strip().toLowerCase(Locale.ROOT);
	}

	private static ApiException emailEmUso() {
		return new ApiException(HttpStatus.CONFLICT, EMAIL_EM_USO, "Este e-mail já tem uma conta. Entre com ele.");
	}
}
