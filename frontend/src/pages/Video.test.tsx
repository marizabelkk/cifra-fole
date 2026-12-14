import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../app/App';
import { SettingsProvider } from '../app/settings';
import { songRepository } from '../storage/songRepository';
import { EXAMPLE_SONG } from '../storage/exampleSong';
import { loadYoutubeApi, YT_SCRIPT_URL, type YTPlayerOptions } from '../video/youtubeApi';

const ID = 'dQw4w9WgXcQ';

function renderAt(path: string) {
  return render(
    <SettingsProvider>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </SettingsProvider>,
  );
}

/** YouTube IFrame API falsa: guarda as opções e deixa o teste disparar eventos. */
function mockYT() {
  const state = { options: null as YTPlayerOptions | null, playerState: -1, time: 0 };
  const player = {
    playVideo: vi.fn(),
    pauseVideo: vi.fn(),
    getCurrentTime: vi.fn(() => state.time),
    getDuration: vi.fn(() => 200),
    getPlaybackRate: () => 1,
    getPlayerState: () => state.playerState,
    destroy: vi.fn(),
  };
  const Player = vi.fn(function (this: unknown, _el: HTMLElement, options: YTPlayerOptions) {
    state.options = options;
    return player;
  });
  window.YT = { Player: Player as unknown as NonNullable<Window['YT']>['Player'] };
  const fire = {
    ready: () => state.options!.events!.onReady!({ target: player }),
    state: (data: number) => {
      state.playerState = data;
      state.options!.events!.onStateChange!({ data, target: player });
    },
    error: (data: number) => state.options!.events!.onError!({ data, target: player }),
  };
  return { Player, player, state, fire };
}

beforeEach(() => {
  localStorage.clear();
  window.scrollBy = vi.fn();
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
});

afterEach(() => {
  delete window.YT;
  delete window.onYouTubeIframeAPIReady;
  document.querySelectorAll(`script[src="${YT_SCRIPT_URL}"]`).forEach((s) => s.remove());
});

describe('campo "Link do YouTube"', () => {
  it('link inválido mostra erro no campo e não salva', async () => {
    const user = userEvent.setup();
    renderAt('/nova');
    await user.type(screen.getByLabelText('Nome da música'), 'Teste');
    fireEvent.change(screen.getByLabelText('Cifra'), { target: { value: '[Intro]\nC  G' } });
    const campo = screen.getByLabelText(/Link do YouTube/);
    await user.type(campo, 'https://www.youtube.com/@canal');
    await user.tab();

    expect(campo).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByText(/Link do YouTube inválido/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Salvar e abrir música' }));
    expect(await songRepository.listar()).toHaveLength(1); // só a de exemplo
  });

  it('link válido salva só o ID', async () => {
    const user = userEvent.setup();
    renderAt('/nova');
    await user.type(screen.getByLabelText('Nome da música'), 'Com vídeo');
    fireEvent.change(screen.getByLabelText('Cifra'), { target: { value: '[Intro]\nC  G' } });
    await user.type(screen.getByLabelText(/Link do YouTube/), `https://youtu.be/${ID}?si=abc`);
    await user.click(screen.getByRole('button', { name: 'Salvar e abrir música' }));

    await screen.findByRole('heading', { name: 'Com vídeo' });
    const salva = (await songRepository.listar()).find((s) => s.titulo === 'Com vídeo')!;
    expect(salva.youtubeId).toBe(ID);
  });
});

describe('tocar com o vídeo', () => {
  async function abrir(youtubeId: string | null) {
    const song = await songRepository.criar({ ...EXAMPLE_SONG, titulo: 'Música com vídeo', youtubeId });
    renderAt(`/musica/${song.id}`);
    await screen.findByRole('heading', { name: 'Música com vídeo' });
  }

  it('sem vídeo, não mostra o botão', async () => {
    await abrir(null);
    expect(screen.queryByRole('button', { name: 'Tocar com o vídeo' })).toBeNull();
  });

  it('cria o player no youtube-nocookie, com playsinline, só depois do clique', async () => {
    const user = userEvent.setup();
    const yt = mockYT();
    await abrir(ID);
    expect(yt.Player).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Tocar com o vídeo' }));
    expect(yt.Player).toHaveBeenCalledTimes(1);
    expect(yt.state.options).toMatchObject({
      videoId: ID,
      host: 'https://www.youtube-nocookie.com',
      playerVars: { playsinline: 1, rel: 0, modestbranding: 1 },
    });
    expect(screen.getByRole('button', { name: 'Fechar vídeo' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Minimizar vídeo' })).toBeInTheDocument();
  });

  it('play do vídeo liga a rolagem automática e pause desliga', async () => {
    const user = userEvent.setup();
    const yt = mockYT();
    await abrir(ID);
    await user.click(screen.getByRole('button', { name: 'Tocar com o vídeo' }));
    const rolagem = screen.getByRole('button', { name: 'Rolagem automática' });

    act(() => yt.fire.ready());
    expect(rolagem).toHaveAttribute('aria-pressed', 'false');
    act(() => yt.fire.state(1)); // PLAYING
    expect(rolagem).toHaveAttribute('aria-pressed', 'true');
    act(() => yt.fire.state(2)); // PAUSED
    expect(rolagem).toHaveAttribute('aria-pressed', 'false');
  });

  it('vídeo carregando (buffering) não desliga a rolagem', async () => {
    const user = userEvent.setup();
    const yt = mockYT();
    await abrir(ID);
    await user.click(screen.getByRole('button', { name: 'Tocar com o vídeo' }));
    const rolagem = screen.getByRole('button', { name: 'Rolagem automática' });
    act(() => yt.fire.ready());
    act(() => yt.fire.state(1)); // PLAYING
    act(() => yt.fire.state(3)); // BUFFERING
    expect(rolagem).toHaveAttribute('aria-pressed', 'true');
    act(() => yt.fire.state(1));
    expect(rolagem).toHaveAttribute('aria-pressed', 'true');
  });

  it('o vídeo não lê o tempo nem reposiciona a cifra', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    const yt = mockYT();
    await abrir(ID);
    await user.click(screen.getByRole('button', { name: 'Tocar com o vídeo' }));
    act(() => yt.fire.ready());
    act(() => yt.fire.state(1));
    yt.state.time = 120; // pulou no vídeo
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(yt.player.getCurrentTime).not.toHaveBeenCalled();
    expect(yt.player.getDuration).not.toHaveBeenCalled();
    vi.useRealTimers();
  });

  it.each([
    [150, /não permite que ele toque fora do YouTube/],
    [101, /não permite que ele toque fora do YouTube/],
    [100, /não existe mais ou é privado/],
  ])('erro %i: aviso e botão "Abrir no YouTube"', async (code, mensagem) => {
    const user = userEvent.setup();
    const yt = mockYT();
    await abrir(ID);
    await user.click(screen.getByRole('button', { name: 'Tocar com o vídeo' }));
    act(() => yt.fire.error(code));

    expect(screen.getByRole('alert')).toHaveTextContent(mensagem);
    const link = screen.getByRole('link', { name: /Abrir no YouTube/ });
    expect(link).toHaveAttribute('href', `https://www.youtube.com/watch?v=${ID}`);
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('fechar destrói o player e para a rolagem', async () => {
    const user = userEvent.setup();
    const yt = mockYT();
    await abrir(ID);
    await user.click(screen.getByRole('button', { name: 'Tocar com o vídeo' }));
    act(() => yt.fire.ready());
    act(() => yt.fire.state(1));
    await user.click(screen.getByRole('button', { name: 'Fechar vídeo' }));

    expect(yt.player.destroy).toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Rolagem automática' })).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('loadYoutubeApi', () => {
  it('só insere o script quando chamado, uma vez, e resolve quando a API avisa', async () => {
    expect(document.querySelector(`script[src="${YT_SCRIPT_URL}"]`)).toBeNull();
    const p1 = loadYoutubeApi();
    const p2 = loadYoutubeApi();
    expect(document.querySelectorAll(`script[src="${YT_SCRIPT_URL}"]`)).toHaveLength(1);

    const fake = { Player: vi.fn() } as unknown as NonNullable<Window['YT']>;
    window.YT = fake;
    window.onYouTubeIframeAPIReady!();
    await expect(p1).resolves.toBe(fake);
    await expect(p2).resolves.toBe(fake);
  });
});
