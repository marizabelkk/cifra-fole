package br.com.cifrafole.importacao;

import br.com.cifrafole.importacao.ImportacaoDtos.ImportacaoRequest;
import br.com.cifrafole.importacao.ImportacaoDtos.ImportacaoResposta;
import br.com.cifrafole.usuario.UsuarioAtual;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

/**
 * Leva para a conta o que está no localStorage, em lotes de até 50 músicas (corpo de até
 * 3 MB; ver LimiteCorpoFilter). Pode ser chamado de novo sem duplicar nada.
 */
@RestController
class ImportacaoController {

	private final ImportacaoService servico;

	ImportacaoController(ImportacaoService servico) {
		this.servico = servico;
	}

	@PostMapping("/api/importar")
	ImportacaoResposta importar(@AuthenticationPrincipal Jwt jwt, @Valid @RequestBody ImportacaoRequest req) {
		return servico.importar(UsuarioAtual.id(jwt), req);
	}
}
