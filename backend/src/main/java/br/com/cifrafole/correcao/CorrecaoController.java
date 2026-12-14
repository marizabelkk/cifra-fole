package br.com.cifrafole.correcao;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import br.com.cifrafole.common.ApiException;
import br.com.cifrafole.correcao.CorrecaoDtos.CorrecaoEntrada;
import br.com.cifrafole.usuario.UsuarioAtual;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Correções de acordes do usuário logado, separadas por instrumento. O símbolo vai na
 * query ({@code ?simbolo=F7M/C}) porque pode ter "/" e "#".
 */
@RestController
@RequestMapping("/api/correcoes")
class CorrecaoController {

	private final CorrecaoDao correcoes;

	CorrecaoController(CorrecaoDao correcoes) {
		this.correcoes = correcoes;
	}

	@GetMapping
	List<Map<String, Object>> listar(@AuthenticationPrincipal Jwt jwt) {
		return correcoes.listar(UsuarioAtual.id(jwt));
	}

	@GetMapping("/{instrumento}")
	Map<String, Object> buscar(@AuthenticationPrincipal Jwt jwt,
			@PathVariable @Pattern(regexp = CorrecaoDtos.INSTRUMENTO) String instrumento,
			@RequestParam @Pattern(regexp = CorrecaoDtos.SIMBOLO) String simbolo) {
		return correcoes.buscar(UsuarioAtual.id(jwt), instrumento, simbolo)
				.orElseThrow(() -> ApiException.naoEncontrado("Este acorde não tem correção."));
	}

	@PutMapping("/{instrumento}")
	Map<String, Object> salvar(@AuthenticationPrincipal Jwt jwt,
			@PathVariable @Pattern(regexp = CorrecaoDtos.INSTRUMENTO) String instrumento,
			@RequestParam @Pattern(regexp = CorrecaoDtos.SIMBOLO) String simbolo,
			@RequestBody CorrecaoEntrada entrada) {
		UUID usuario = UsuarioAtual.id(jwt);
		Map<String, Object> dados = FormatoCorrecao.dados(instrumento, entrada, "");
		correcoes.salvar(usuario, instrumento, simbolo, dados, Instant.now());
		return correcoes.buscar(usuario, instrumento, simbolo).orElseThrow();
	}

	/** Voltar ao automático. Responde 204 mesmo se não havia correção. */
	@DeleteMapping("/{instrumento}")
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void apagar(@AuthenticationPrincipal Jwt jwt,
			@PathVariable @Pattern(regexp = CorrecaoDtos.INSTRUMENTO) String instrumento,
			@RequestParam @Pattern(regexp = CorrecaoDtos.SIMBOLO) String simbolo) {
		correcoes.apagar(UsuarioAtual.id(jwt), instrumento, simbolo);
	}
}
