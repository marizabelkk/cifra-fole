package br.com.cifrafole.youtube;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.times;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import br.com.cifrafole.common.ApiException;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

/** Cache, limite por pessoa e cota, com o cliente do YouTube simulado. */
class BuscaYoutubeServiceTest {

	private static final VideoDto VIDEO = new VideoDto("dQw4w9WgXcQ", "Música", "Canal", null, null);

	private final YoutubeClient youtube = mock(YoutubeClient.class);
	private final Clock clock = mock(Clock.class);
	private final UUID ana = UUID.randomUUID();
	private Instant agora = Instant.parse("2026-12-15T15:00:00Z");
	private BuscaYoutubeService busca;

	@BeforeEach
	void preparar() {
		when(clock.instant()).thenAnswer(i -> agora);
		when(youtube.configurado()).thenReturn(true);
		when(youtube.buscar(any())).thenReturn(List.of(VIDEO));
		when(youtube.duracoes(any())).thenReturn(Map.of(VIDEO.youtubeId(), "4:12"));
		busca = new BuscaYoutubeService(youtube, 3, 2, Duration.ofDays(7), clock);
	}

	private void recusa(UUID quem, String q, String codigo) {
		assertThatThrownBy(() -> busca.comLogin(quem, q))
				.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.codigo()).isEqualTo(codigo));
	}

	@Test
	void mesmaConsultaVemDoCacheComADuracaoPorSeteDias() {
		assertThat(busca.comLogin(ana, "São João  Zé").getFirst().duracao()).isEqualTo("4:12");
		agora = agora.plus(Duration.ofDays(6));
		assertThat(busca.comLogin(UUID.randomUUID(), " sao joao ZE ").getFirst().duracao()).isEqualTo("4:12");
		verify(youtube, times(1)).buscar("São João Zé");
		verify(youtube, times(1)).duracoes(any());

		agora = agora.plus(Duration.ofDays(1));
		busca.comLogin(ana, "São João Zé");
		verify(youtube, times(2)).buscar(any());
	}

	@Test
	void seADuracaoFalharMostraSemElaETentaSoElaDepois() {
		when(youtube.duracoes(any())).thenThrow(new YoutubeClient.CotaEsgotadaException())
				.thenReturn(Map.of(VIDEO.youtubeId(), "4:12"));
		assertThat(busca.comLogin(ana, "asa")).containsExactly(VIDEO);
		assertThat(busca.comLogin(ana, "asa").getFirst().duracao()).isEqualTo("4:12");
		verify(youtube, times(1)).buscar(any());
		busca.comLogin(ana, "outra"); // a cota das durações não bloqueia as buscas
	}

	@Test
	void semResultadosTambemVaiParaOCacheENaoPedeDuracao() {
		when(youtube.buscar(any())).thenReturn(List.of());
		assertThat(busca.comLogin(ana, "nada")).isEmpty();
		assertThat(busca.comLogin(ana, "nada")).isEmpty();
		verify(youtube, times(1)).buscar(any());
		verify(youtube, never()).duracoes(any());
	}

	@Test
	void limitePorPessoaEm24HorasSemContarOCache() {
		for (String q : List.of("um", "dois", "tres")) busca.comLogin(ana, q);
		recusa(ana, "quatro", "limite_buscas");
		busca.comLogin(ana, "um"); // do cache
		busca.comLogin(UUID.randomUUID(), "quatro"); // outra pessoa
		agora = agora.plus(Duration.ofHours(24));
		busca.comLogin(ana, "cinco");
	}

	@Test
	void semLoginOLimiteEMenorEPorIpSemContarOCache() {
		busca.comLogin(ana, "do cache");
		busca.semLogin("200.1.1.1", "um");
		busca.semLogin("200.1.1.1", "do cache");
		busca.semLogin("200.1.1.1", "dois");
		assertThatThrownBy(() -> busca.semLogin("200.1.1.1", "tres"))
				.isInstanceOfSatisfying(ApiException.class, e -> {
					assertThat(e.codigo()).isEqualTo("limite_buscas");
					assertThat(e.getMessage()).contains("Entre na sua conta");
				});
		busca.semLogin("200.1.1.1", "um"); // o cache continua valendo
		busca.semLogin("200.1.1.2", "tres"); // outro IP
		busca.comLogin(ana, "quatro"); // com login, a conta é da pessoa
		agora = agora.plus(Duration.ofHours(24));
		busca.semLogin("200.1.1.1", "cinco");
	}

	@Test
	void ipv6ContaPelaRede() {
		assertThat(BuscaYoutubeService.rede("2804:14c:1:2::a")).isEqualTo(BuscaYoutubeService.rede("2804:14c:1:2:ffff::b"));
		assertThat(BuscaYoutubeService.rede("2804:14c:1:3::a")).isNotEqualTo(BuscaYoutubeService.rede("2804:14c:1:2::a"));
		assertThat(BuscaYoutubeService.rede("200.1.1.1")).isEqualTo("200.1.1.1");
	}

	@Test
	void cotaEsgotadaNaoChamaMaisOYoutubeAteZerar() {
		busca.comLogin(ana, "guardada");
		when(youtube.buscar(any())).thenThrow(new YoutubeClient.CotaEsgotadaException());
		recusa(ana, "asa", "cota_youtube");
		recusa(ana, "outra", "cota_youtube");
		verify(youtube, times(2)).buscar(any());
		assertThat(busca.comLogin(ana, "guardada")).hasSize(1);

		// Meia-noite na Califórnia em dezembro = 8h UTC.
		agora = Instant.parse("2026-12-16T07:59:00Z");
		recusa(ana, "asa", "cota_youtube");
		verify(youtube, times(2)).buscar(any());
		agora = Instant.parse("2026-12-16T08:00:00Z");
		recusa(ana, "asa", "cota_youtube");
		verify(youtube, times(3)).buscar(any());
	}

	@Test
	void falhaPassageiraNaoVaiParaOCache() {
		when(youtube.buscar(any())).thenThrow(new YoutubeClient.IndisponivelException()).thenReturn(List.of(VIDEO));
		recusa(ana, "asa", "youtube_indisponivel");
		assertThat(busca.comLogin(ana, "asa")).hasSize(1);
	}

	@Test
	void semChaveOuComConsultaInvalidaNaoChamaOYoutube() {
		recusa(ana, " a ", "dados_invalidos");
		recusa(ana, "x".repeat(201), "dados_invalidos");
		when(youtube.configurado()).thenReturn(false);
		recusa(ana, "asa", "youtube_indisponivel");
		verify(youtube, never()).buscar(any());
	}
}
