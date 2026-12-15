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
		busca = new BuscaYoutubeService(youtube, 3, Duration.ofDays(7), clock);
	}

	private void recusa(UUID quem, String q, String codigo) {
		assertThatThrownBy(() -> busca.buscar(quem, q))
				.isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.codigo()).isEqualTo(codigo));
	}

	@Test
	void mesmaConsultaVemDoCacheComADuracaoPorSeteDias() {
		assertThat(busca.buscar(ana, "São João  Zé").getFirst().duracao()).isEqualTo("4:12");
		agora = agora.plus(Duration.ofDays(6));
		assertThat(busca.buscar(UUID.randomUUID(), " sao joao ZE ").getFirst().duracao()).isEqualTo("4:12");
		verify(youtube, times(1)).buscar("São João Zé");
		verify(youtube, times(1)).duracoes(any());

		agora = agora.plus(Duration.ofDays(1));
		busca.buscar(ana, "São João Zé");
		verify(youtube, times(2)).buscar(any());
	}

	@Test
	void seADuracaoFalharMostraSemElaETentaSoElaDepois() {
		when(youtube.duracoes(any())).thenThrow(new YoutubeClient.CotaEsgotadaException())
				.thenReturn(Map.of(VIDEO.youtubeId(), "4:12"));
		assertThat(busca.buscar(ana, "asa")).containsExactly(VIDEO);
		assertThat(busca.buscar(ana, "asa").getFirst().duracao()).isEqualTo("4:12");
		verify(youtube, times(1)).buscar(any());
		busca.buscar(ana, "outra"); // a cota das durações não bloqueia as buscas
	}

	@Test
	void semResultadosTambemVaiParaOCacheENaoPedeDuracao() {
		when(youtube.buscar(any())).thenReturn(List.of());
		assertThat(busca.buscar(ana, "nada")).isEmpty();
		assertThat(busca.buscar(ana, "nada")).isEmpty();
		verify(youtube, times(1)).buscar(any());
		verify(youtube, never()).duracoes(any());
	}

	@Test
	void limitePorPessoaEm24HorasSemContarOCache() {
		for (String q : List.of("um", "dois", "tres")) busca.buscar(ana, q);
		recusa(ana, "quatro", "limite_buscas");
		busca.buscar(ana, "um"); // do cache
		busca.buscar(UUID.randomUUID(), "quatro"); // outra pessoa
		agora = agora.plus(Duration.ofHours(24));
		busca.buscar(ana, "cinco");
	}

	@Test
	void cotaEsgotadaNaoChamaMaisOYoutubeAteZerar() {
		busca.buscar(ana, "guardada");
		when(youtube.buscar(any())).thenThrow(new YoutubeClient.CotaEsgotadaException());
		recusa(ana, "asa", "cota_youtube");
		recusa(ana, "outra", "cota_youtube");
		verify(youtube, times(2)).buscar(any());
		assertThat(busca.buscar(ana, "guardada")).hasSize(1);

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
		assertThat(busca.buscar(ana, "asa")).hasSize(1);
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
