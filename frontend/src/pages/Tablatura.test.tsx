import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../app/App';
import { SettingsProvider } from '../app/settings';
import { songRepository } from '../storage/songRepository';
import fixture from '../music/__fixtures__/tablatura.txt?raw';

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function abrir(instrumento: 'violao' | 'sanfona', texto = fixture) {
  localStorage.setItem('cifrafole:instrumento', instrumento);
  const song = await songRepository.criar({ titulo: 'Com tablatura', artista: '', estilo: 'Outro', tom: 'C', texto });
  render(
    <SettingsProvider>
      <MemoryRouter initialEntries={[`/musica/${song.id}`]}>
        <AppRoutes />
      </MemoryRouter>
    </SettingsProvider>,
  );
  await screen.findByRole('heading', { name: 'Com tablatura' });
}

const folha = () => document.querySelector('.cifra') as HTMLElement;
const titulos = () => within(folha()).getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
const resumos = () => [...folha().querySelectorAll('.cifra-tab-acordes')].map((e) => e.textContent);
const tabs = () => folha().querySelectorAll('.cifra-tab').length;
const mostrar = () => within(folha()).queryAllByRole('button', { name: 'Mostrar tablatura do violão' });
const agora = () =>
  within(screen.getByRole('complementary', { name: 'Acorde selecionado' })).getByRole('heading', { level: 2 }).textContent;
const depois = () => screen.getByLabelText(/^Depois:/).getAttribute('aria-label');

describe('tablatura do violão na cifra', () => {
  it('modo Violão: tudo como escrito, sem botão', async () => {
    await abrir('violao');
    expect(tabs()).toBe(14);
    expect(titulos()).toEqual(['Tab - Intro', 'Primeira Parte', 'Solo', 'Final']);
    expect(folha()).toHaveTextContent('Parte 1 de 2');
    expect(mostrar()).toHaveLength(0);
    expect(agora()).toBe('G');
  });

  it('modo Sanfona: só os acordes em sequência e o botão; sem acordes, só o botão', async () => {
    await abrir('sanfona');
    expect(tabs()).toBe(0);
    expect(folha()).not.toHaveTextContent('Parte 1 de 2');
    expect(resumos()).toEqual(['G · D5', 'Am7 · C']);
    expect(mostrar()).toHaveLength(3); // o Solo não tem acordes: fica o botão
    expect(titulos()).toEqual(['Intro', 'Primeira Parte', 'Solo', 'Final']);
    expect(folha()).toHaveTextContent('E - depois - outra linha inventada');
  });

  it('o botão abre e fecha só aquele bloco', async () => {
    const user = userEvent.setup();
    await abrir('sanfona');
    await user.click(mostrar()[0]);
    expect(agora()).toBe('F'); // abrir não troca o acorde do painel
    expect(tabs()).toBe(6);
    expect(resumos()).toEqual(['Am7 · C']);
    expect(mostrar()).toHaveLength(2);
    const esconder = within(folha()).getByRole('button', { name: 'Esconder tablatura do violão' });
    expect(esconder).toHaveAttribute('aria-expanded', 'true');
    expect(esconder).toHaveFocus();
    await user.click(esconder);
    expect(tabs()).toBe(0);
  });

  it('começa no primeiro acorde fora da tablatura; os da linha resumida são clicáveis e transpõem', async () => {
    const user = userEvent.setup();
    await abrir('sanfona');
    expect(agora()).toBe('F');
    await user.click(within(folha()).getByRole('button', { name: 'Acorde D5' }));
    expect(agora()).toBe('D5');
    expect(depois()).toBe('Depois: Am7');
    await user.click(screen.getByRole('button', { name: 'Subir meio tom' }));
    await user.click(screen.getByRole('button', { name: 'Subir meio tom' }));
    expect(resumos()).toEqual(['A · E5', 'Bm7 · D']);
  });

  it('"Depois" pula a tablatura escondida', async () => {
    const user = userEvent.setup();
    const bloco = 'G  Am\nE|--0--|\nB|--1--|\nG|--0--|\nD|--2--|';
    await abrir('sanfona', `C\nUma letra\n\n${bloco}\n\nF\nOutra letra`);
    expect(agora()).toBe('C');
    expect(depois()).toBe('Depois: F');
    await user.click(mostrar()[0]);
    expect(depois()).toBe('Depois: G');
    await user.click(screen.getByRole('button', { name: 'Violão' }));
    expect(depois()).toBe('Depois: G');
  });

  it('música só com tablatura: os acordes dela continuam valendo', async () => {
    await abrir('sanfona', '[Tab]\nG  Am\nE|--0--|\nB|--1--|\nG|--0--|\nD|--2--|');
    expect(agora()).toBe('G');
    expect(depois()).toBe('Depois: Am');
    expect(folha().querySelectorAll('[data-count="2"]')).toHaveLength(1);
    expect(within(folha()).queryByRole('heading')).toBeNull();
  });

  it('o acorde automático da rolagem ignora o bloco escondido, mesmo na altura de leitura', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    localStorage.setItem('cifrafole:acompanhar', 'sim');
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 600 });
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
    window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 99999 });
    // A leitura fica em y = 200. Os resumos estão em 190; as linhas F, C e Dm, C em 150 e 500.
    let topoF = 250;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      const t = this.textContent ?? '';
      const top = this.classList.contains('cifra-tab-acordes') ? 190 : t.startsWith('Dm') ? 500 : topoF;
      return { top, height: 20, left: 0, width: 100, right: 100, bottom: top + 20 } as DOMRect;
    });
    await abrir('sanfona');
    await user.click(screen.getByRole('button', { name: 'Rolagem automática' }));
    topoF = 10; // passou mais da metade do caminho até a próxima linha? (200-10)/(500-10) = 0,39
    act(() => void vi.advanceTimersByTime(600));
    expect(agora()).toBe('F');
    topoF = -200; // (200+200)/(500+200) = 0,57: segundo acorde da linha
    act(() => void vi.advanceTimersByTime(600));
    expect(agora()).toBe('C');
    expect(resumos()).toEqual(['G · D5', 'Am7 · C']);
  });
});
