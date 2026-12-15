package br.com.cifrafole.youtube;

import java.util.List;

import br.com.cifrafole.usuario.UsuarioAtual;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Sugestão de vídeos do YouTube para uma música, com ou sem login (muda só o limite). */
@RestController
@RequestMapping("/api/youtube")
class YoutubeController {

	private final BuscaYoutubeService busca;

	YoutubeController(BuscaYoutubeService busca) {
		this.busca = busca;
	}

	@GetMapping("/busca")
	List<VideoDto> buscar(@AuthenticationPrincipal Jwt jwt, @RequestParam String q, HttpServletRequest http) {
		return jwt != null ? busca.comLogin(UsuarioAtual.id(jwt), q) : busca.semLogin(http.getRemoteAddr(), q);
	}
}
