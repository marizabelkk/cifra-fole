import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../app/App';
import { useAutoScroll } from '../app/hooks';
import { SettingsProvider } from '../app/settings';
import { configuracaoLocal } from '../storage/configuracoesRepository';
import { EXAMPLE_SONG } from '../storage/exampleSong';
import { encerrarSessao } from '../storage/sessao';
import { songRepository } from '../storage/songRepository';
import { fakeApi, jaLogado, renovacaoQueAceita } from '../testes/fakeApi';
import type { YTPlayerOptions } from '../video/youtubeApi';

// Página de 1000 px numa tela de 600: o fim da rolagem é 400.
const FIM = 400;
let y = 0;

beforeEach(() => {
  localStorage.clear();
  y = 0;
  // Quadros, relógio e timers falsos, todos no mesmo tempo.
  vi.useFakeTimers({
    shouldAdvanceTime: true,
    toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
  });
  Object.defineProperty(window, 'scrollY', { configurable: true, get: () => y });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 600 });
  Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 1000 });
  window.scrollTo = ((_: number, top: number) => {
    y = Math.max(0, Math.min(top, FIM));
  }) as typeof window.scrollTo;
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete window.YT;
  encerrarSessao();
});

const passar = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
/** A pessoa rola a página até `top`. */
const rolarNaMao = (top: number) =>
  act(() => {
    y = top;
    window.dispatchEvent(new Event('scroll'));
  });

describe('useAutoScroll repetindo', () => {
  function rolar(espera: number | null, inicio = FIM - 10) {
    y = inicio;
    const onEnd = vi.fn();
    const h = renderHook(({ ativo, px }) => useAutoScroll(ativo, px, onEnd, espera), {
      initialProps: { ativo: true, px: 60 },
    });
    return { onEnd, ...h };
  }

  it('chega ao fim, espera, volta suavemente ao topo e recomeça a descer', () => {
    const { onEnd } = rolar(5000);
    passar(500);
    expect(y).toBeGreaterThanOrEqual(FIM - 2);
    passar(4000);
    expect(y).toBeGreaterThanOrEqual(FIM - 2); // ainda esperando
    passar(1300);
    expect(y).toBeGreaterThan(0); // no meio da volta, sem pular
    expect(y).toBeLessThan(FIM);
    passar(700);
    expect(y).toBeLessThan(40); // chegou ao topo
    const noTopo = y;
    passar(1000);
    expect(y).toBeGreaterThan(noTopo + 50); // desce de novo, 60 px/s
    expect(onEnd).not.toHaveBeenCalled();
  });

  it('sem repetir, para no fim', () => {
    const { onEnd } = rolar(null);
    passar(8000);
    expect(onEnd).toHaveBeenCalledTimes(1);
    expect(y).toBeGreaterThanOrEqual(FIM - 2);
  });

  it('rolar na mão durante a espera cancela a volta ao topo', () => {
    const { onEnd } = rolar(5000);
    passar(1000);
    rolarNaMao(200);
    expect(onEnd).toHaveBeenCalledTimes(1);
    passar(10000);
    expect(y).toBe(200);
  });

  it('gesto de rolar durante a volta cancela onde estiver', () => {
    const { onEnd } = rolar(3000);
    passar(3700);
    expect(y).toBeGreaterThan(0);
    expect(y).toBeLessThan(FIM);
    act(() => void window.dispatchEvent(new Event('wheel')));
    const onde = y;
    passar(5000);
    expect(y).toBe(onde);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('desligar durante a espera cancela; mudar a velocidade não recomeça a espera', () => {
    const { rerender } = rolar(5000);
    passar(4000);
    rerender({ ativo: true, px: 30 });
    passar(3000);
    expect(y).toBeLessThan(FIM / 2); // a volta começou nos 5 s

    const outro = rolar(5000);
    passar(1000);
    outro.rerender({ ativo: false, px: 60 });
    passar(10000);
    expect(outro.onEnd).not.toHaveBeenCalled();
  });

  it('cifra que cabe na tela: para, sem ficar repetindo', () => {
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 600 });
    const { onEnd } = rolar(3000, 0);
    passar(100);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it('quem pediu menos movimento volta ao topo sem animação', () => {
    vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduced-motion') }));
    rolar(3000);
    passar(3300);
    expect(y).toBeLessThan(20);
  });
});

describe('na tela da música', () => {
  async function abrir(youtubeId: string | null = null) {
    const song = await songRepository.criar({ ...EXAMPLE_SONG, titulo: 'Repetindo', youtubeId });
    render(
      <SettingsProvider>
        <MemoryRouter initialEntries={[`/musica/${song.id}`]}>
          <AppRoutes />
        </MemoryRouter>
      </SettingsProvider>,
    );
    await screen.findByRole('heading', { name: 'Repetindo' });
    return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
  }
  const rolagem = () => screen.getByRole('button', { name: 'Rolagem automática' });

  it('opção ligada por padrão, com 5 s; as escolhas ficam salvas no aparelho', async () => {
    const user = await abrir();
    const opcao = screen.getByRole('checkbox', { name: 'Repetir ao chegar no fim' });
    const espera = screen.getByRole('combobox', { name: 'Espera antes de repetir' });
    expect(opcao).toBeChecked();
    expect(espera).toHaveValue('5');
    expect([...espera.querySelectorAll('option')].map((o) => o.value)).toEqual(['3', '5', '10']);
    await user.selectOptions(espera, '10');
    expect(configuracaoLocal()).toMatchObject({ repetir: true, esperaRepetir: 10 });
    await user.click(opcao);
    expect(configuracaoLocal().repetir).toBe(false);
    expect(screen.queryByRole('combobox', { name: 'Espera antes de repetir' })).toBeNull();
  });

  it('a velocidade escolhida fica salva e vale ao abrir de novo', async () => {
    await abrir();
    const controle = () => screen.getByRole('slider', { name: 'Velocidade da rolagem' });
    expect(controle()).toHaveValue('2');
    fireEvent.change(controle(), { target: { value: '4' } });
    expect(configuracaoLocal().velocidade).toBe(4);
    cleanup();
    await abrir();
    expect(controle()).toHaveValue('4');
  });

  it('com login, salva na conta', async () => {
    jaLogado();
    const salvas: unknown[] = [];
    const musica = { ...EXAMPLE_SONG, id: 'm1', titulo: 'Repetindo', favorita: false, transposicao: 0, abertaEm: null };
    fakeApi({
      'POST /api/auth/renovar': renovacaoQueAceita(),
      'POST /api/musicas': () => ({ status: 201, body: musica }),
      'GET /api/musicas/m1': () => ({ status: 200, body: musica }),
      'PUT /api/musicas/m1': () => ({ status: 200, body: musica }),
      'GET /api/correcoes': () => ({ status: 200, body: [] }),
      // Conta salva por uma versão anterior, sem as opções novas: valem os padrões.
      'GET /api/configuracoes': () => ({
        status: 200,
        body: { instrumento: 'sanfona', baixos: 80, tema: 'light', tamanhoLetra: 17, acompanhar: false, velocidade: 2 },
      }),
      'PUT /api/configuracoes': (c) => {
        salvas.push(c.body);
        return { status: 200, body: c.body };
      },
    });
    const user = await abrir();
    expect(screen.getByRole('checkbox', { name: 'Repetir ao chegar no fim' })).toBeChecked();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Espera antes de repetir' }), '3');
    fireEvent.change(screen.getByRole('slider', { name: 'Velocidade da rolagem' }), { target: { value: '5' } });
    await waitFor(() => expect(salvas.at(-1)).toMatchObject({ repetir: true, esperaRepetir: 3, velocidade: 5 }), { timeout: 3000 });
  });

  it('rolar na mão durante a espera desliga a rolagem', async () => {
    const user = await abrir();
    y = FIM - 1;
    await user.click(rolagem());
    passar(1000);
    expect(rolagem()).toHaveAttribute('aria-pressed', 'true');
    rolarNaMao(150);
    expect(rolagem()).toHaveAttribute('aria-pressed', 'false');
    passar(8000);
    expect(y).toBe(150);
  });

  it('com o vídeo: repete enquanto ele toca e para quando ele termina', async () => {
    let opcoes: YTPlayerOptions | null = null;
    const player = { playVideo: vi.fn(), pauseVideo: vi.fn(), destroy: vi.fn() };
    window.YT = {
      Player: vi.fn(function (_el: HTMLElement, o: YTPlayerOptions) {
        opcoes = o;
        return player;
      }),
    } as unknown as NonNullable<Window['YT']>;
    const estado = (data: number) => act(() => opcoes!.events!.onStateChange!({ data, target: player as never }));

    const user = await abrir('dQw4w9WgXcQ');
    await user.click(screen.getByRole('button', { name: 'Tocar com o vídeo' }));
    await waitFor(() => expect(opcoes).not.toBeNull());
    y = FIM - 1;
    estado(1); // PLAYING
    passar(6500);
    expect(y).toBeLessThan(FIM / 2); // voltou ao topo com o vídeo tocando

    y = FIM;
    passar(1000); // no fim de novo, esperando
    estado(0); // ENDED
    expect(rolagem()).toHaveAttribute('aria-pressed', 'false');
    passar(10000);
    expect(y).toBe(FIM);
  });
});
