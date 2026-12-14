package br.com.cifrafole.acorde;

import java.util.List;

import br.com.cifrafole.correcao.CorrecaoDtos;
import br.com.cifrafole.usuario.UsuarioAtual;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Aba Acordes ("Já sei"). O símbolo vai na query ({@code ?simbolo=F7M/C}), já normalizado
 * pelo front. Marcar e desmarcar respondem 204 e podem ser repetidos.
 */
@RestController
@RequestMapping("/api/acordes-sabidos")
class AcordeSabidoController {

	private final AcordeSabidoDao acordes;

	AcordeSabidoController(AcordeSabidoDao acordes) {
		this.acordes = acordes;
	}

	@GetMapping
	List<String> listar(@AuthenticationPrincipal Jwt jwt) {
		return acordes.listar(UsuarioAtual.id(jwt));
	}

	@PutMapping
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void marcar(@AuthenticationPrincipal Jwt jwt, @RequestParam @Pattern(regexp = CorrecaoDtos.SIMBOLO) String simbolo) {
		acordes.marcar(UsuarioAtual.id(jwt), simbolo);
	}

	@DeleteMapping
	@ResponseStatus(HttpStatus.NO_CONTENT)
	void desmarcar(@AuthenticationPrincipal Jwt jwt, @RequestParam @Pattern(regexp = CorrecaoDtos.SIMBOLO) String simbolo) {
		acordes.desmarcar(UsuarioAtual.id(jwt), simbolo);
	}
}
