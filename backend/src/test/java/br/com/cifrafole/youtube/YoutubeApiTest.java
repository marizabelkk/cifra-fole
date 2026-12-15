package br.com.cifrafole.youtube;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.io.IOException;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import br.com.cifrafole.DadosTest;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.ResultActions;

/**
 * GET /api/youtube/busca com um servidor local fazendo o papel do YouTube. Cada teste usa uma
 * consulta própria (o cache é o mesmo durante a classe); os de cota esgotada recriam a
 * aplicação, que fica bloqueada até a cota zerar.
 */
class YoutubeApiTest extends DadosTest {

	record Pedido(String caminho, String query, String chave) {
	}

	private static final String BUSCA = """
			{"items": [
			  {"id": {"videoId": "dQw4w9WgXcQ"}, "snippet": {"title": "Z&eacute; &amp; Maria &lt;b&gt;ao vivo&lt;/b&gt;",
			    "channelTitle": "Canal d&#39;Oeste", "thumbnails": {"medium": {"url": "https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg"}}}},
			  {"id": {"videoId": "abcdefghij1"}, "snippet": {"title": "Outra", "channelTitle": "",
			    "thumbnails": {"medium": {"url": "https://mal.exemplo/ytimg.com.jpg"}}}},
			  {"id": {"videoId": "\\"><script>"}, "snippet": {"title": "ID ruim"}}
			]}""";
	private static final String DURACOES = """
			{"items": [{"id": "dQw4w9WgXcQ", "contentDetails": {"duration": "PT4M12S"}},
			           {"id": "abcdefghij1", "contentDetails": {"duration": "P0D"}}]}""";

	private static final List<Pedido> pedidos = new CopyOnWriteArrayList<>();
	private static volatile int statusBusca;
	private static volatile String corpoBusca;
	private static volatile int statusVideos;
	private static final HttpServer servidor = subir();

	private static HttpServer subir() {
		try {
			HttpServer s = HttpServer.create(new InetSocketAddress(InetAddress.getLoopbackAddress(), 0), 0);
			s.createContext("/search", t -> responder(t, statusBusca, corpoBusca));
			s.createContext("/videos", t -> responder(t, statusVideos, DURACOES));
			s.start();
			return s;
		}
		catch (IOException e) {
			throw new IllegalStateException(e);
		}
	}

	private static void responder(HttpExchange t, int status, String corpo) throws IOException {
		pedidos.add(new Pedido(t.getRequestURI().getPath(), t.getRequestURI().getQuery(),
				t.getRequestHeaders().getFirst("X-Goog-Api-Key")));
		byte[] bytes = corpo.getBytes(StandardCharsets.UTF_8);
		t.sendResponseHeaders(status, bytes.length);
		t.getResponseBody().write(bytes);
		t.close();
	}

	@DynamicPropertySource
	static void youtube(DynamicPropertyRegistry r) {
		r.add("cifrafole.youtube.chave", () -> "chave-de-teste");
		r.add("cifrafole.youtube.url", () -> "http://localhost:" + servidor.getAddress().getPort());
	}

	@AfterAll
	static void parar() {
		servidor.stop(0);
	}

	@BeforeEach
	void preparar() {
		pedidos.clear();
		statusBusca = 200;
		corpoBusca = BUSCA;
		statusVideos = 200;
	}

	private ResultActions buscar(Sessao s, String q) throws Exception {
		return mvc.perform(get("/api/youtube/busca").param("q", q).header("Authorization", s.bearer()));
	}

	@Test
	void devolveTextoPuroDuracaoESoDadosValidosDoYoutube() throws Exception {
		Sessao ana = novaConta("Ana");
		buscar(ana, "Zé & Maria + forró").andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].youtubeId").value("dQw4w9WgXcQ"))
				.andExpect(jsonPath("$[0].titulo").value("Zé & Maria <b>ao vivo</b>"))
				.andExpect(jsonPath("$[0].canal").value("Canal d'Oeste"))
				.andExpect(jsonPath("$[0].miniatura").value("https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg"))
				.andExpect(jsonPath("$[0].duracao").value("4:12"))
				.andExpect(jsonPath("$[1].miniatura").isEmpty())
				.andExpect(jsonPath("$[1].duracao").isEmpty());

		assertThat(pedidos).extracting(Pedido::caminho).containsExactly("/search", "/videos");
		assertThat(pedidos).allSatisfy(p -> {
			assertThat(p.chave()).isEqualTo("chave-de-teste");
			assertThat(p.query()).doesNotContain("chave-de-teste");
		});
		assertThat(pedidos.get(0).query()).contains("type=video", "maxResults=5", "regionCode=BR",
				"relevanceLanguage=pt", "q=Zé & Maria + forró");
		assertThat(pedidos.get(1).query()).contains("part=contentDetails", "id=dQw4w9WgXcQ,abcdefghij1");
	}

	@Test
	void seADuracaoFalharDevolveOsVideosSemEla() throws Exception {
		statusVideos = 500;
		buscar(novaConta("Ana"), "sem duração").andExpect(status().isOk())
				.andExpect(jsonPath("$.length()").value(2))
				.andExpect(jsonPath("$[0].duracao").isEmpty());
	}

	@Test
	@DirtiesContext
	void cotaEsgotada() throws Exception {
		statusBusca = 403;
		corpoBusca = "{\"error\": {\"code\": 403, \"errors\": [{\"reason\": \"quotaExceeded\"}]}}";
		buscar(novaConta("Ana"), "asa").andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.codigo").value("cota_youtube"))
				.andExpect(jsonPath("$.mensagem").value("Busca de vídeos indisponível hoje. Cole o link manualmente."));
	}

	@Test
	@DirtiesContext
	void cotaDeBuscasPorDiaTambemPodeVirComo429() throws Exception {
		statusBusca = 429;
		corpoBusca = "{\"error\": {\"message\": \"Quota exceeded: Search Queries per day\", \"errors\": [{\"reason\": \"rateLimitExceeded\"}]}}";
		buscar(novaConta("Ana"), "asa").andExpect(jsonPath("$.codigo").value("cota_youtube"));
	}

	@Test
	void outrosErrosDoYoutubeNaoVazamDetalhes() throws Exception {
		Sessao ana = novaConta("Ana");
		statusBusca = 400;
		corpoBusca = "{\"error\": {\"message\": \"API key not valid\", \"errors\": [{\"reason\": \"badRequest\"}]}}";
		buscar(ana, "asa").andExpect(status().isServiceUnavailable())
				.andExpect(jsonPath("$.codigo").value("youtube_indisponivel"))
				.andExpect(jsonPath("$.mensagem").value("Não foi possível buscar vídeos agora. Cole o link manualmente."));
		statusBusca = 200;
		corpoBusca = "<html>não é JSON</html>";
		buscar(ana, "asa").andExpect(jsonPath("$.codigo").value("youtube_indisponivel"));
	}

	private ResultActions buscarSemLogin(String ip, String q) throws Exception {
		return mvc.perform(get("/api/youtube/busca").param("q", q).with(r -> {
			r.setRemoteAddr(ip);
			return r;
		}));
	}

	@Test
	void semLoginSao10PorIpEComLogin30() throws Exception {
		for (int i = 0; i < 10; i++) buscarSemLogin("10.9.0.1", "sem login " + i).andExpect(status().isOk());
		buscarSemLogin("10.9.0.1", "sem login 10").andExpect(status().isTooManyRequests())
				.andExpect(jsonPath("$.codigo").value("limite_buscas"));
		buscarSemLogin("10.9.0.1", "sem login 3").andExpect(status().isOk()); // do cache
		buscarSemLogin("10.9.0.2", "sem login 10").andExpect(status().isOk()); // outro IP

		Sessao ana = novaConta("Ana");
		for (int i = 0; i < 30; i++) buscar(ana, "com login " + i).andExpect(status().isOk());
		buscar(ana, "com login 30").andExpect(status().isTooManyRequests());
	}

	@Test
	void tokenInvalidoContinuaSendoRecusado() throws Exception {
		// O front precisa do 401 para renovar o token, em vez de cair no limite de quem não entrou.
		mvc.perform(get("/api/youtube/busca").param("q", "asa").header("Authorization", "Bearer invalido"))
				.andExpect(status().isUnauthorized());
		assertThat(pedidos).isEmpty();
	}

	@Test
	void precisaDaConsulta() throws Exception {
		mvc.perform(get("/api/youtube/busca")).andExpect(status().isBadRequest());
		getComo(novaConta("Ana"), "/api/youtube/busca").andExpect(status().isBadRequest());
		assertThat(pedidos).isEmpty();
	}

	@Test
	void formatos() {
		assertThat(YoutubeClient.duracao("PT1H2M3S")).isEqualTo("1:02:03");
		assertThat(YoutubeClient.duracao("PT45S")).isEqualTo("0:45");
		assertThat(YoutubeClient.duracao("qualquer")).isNull();
		assertThat(YoutubeClient.texto("a‮b\nc")).isEqualTo("a b c");
		assertThat(YoutubeClient.miniatura("http://i.ytimg.com/x.jpg")).isNull();
		assertThat(YoutubeClient.miniatura("não é url")).isNull();
	}
}
