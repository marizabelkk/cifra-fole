import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../app/App';
import { SettingsProvider } from '../app/settings';
import { posicaoDoCartao } from '../components/CartaoAcorde';
import { correcoesRepository } from '../storage/correcoesRepository';
import { songRepository } from '../storage/songRepository';

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({ shouldAdvanceTime: true });
});
afterEach(() => vi.useRealTimers());

async function abrirExemplo() {
  const [song] = await songRepository.listar();
  render(
    <SettingsProvider>
      <MemoryRouter initialEntries={[`/musica/${song.id}`]}>
        <AppRoutes />
      </MemoryRouter>
    </SettingsProvider>,
  );
  await screen.findByRole('heading', { name: 'Sanfona na Varanda' });
  return userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
}

const folha = () => document.querySelector('.cifra') as HTMLElement;
const acorde = (nome: string) => within(folha()).getAllByRole('button', { name: `Acorde ${nome}` })[0];
const passar = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const cartao = () => screen.queryByRole('tooltip');

describe('cartão do acorde ao passar o mouse', () => {
  it('abre só depois de 0,3 s em cima do acorde e some ao sair', async () => {
    const user = await abrirExemplo();
    const alvo = acorde('F7M/C');
    await user.hover(alvo);
    passar(200);
    expect(cartao()).toBeNull();
    passar(150);
    expect(cartao()).toHaveTextContent('F7M/C');
    expect(alvo).toHaveAttribute('aria-describedby', cartao()!.id);

    await user.unhover(alvo);
    expect(cartao()).toBeNull();
    expect(alvo).not.toHaveAttribute('aria-describedby');
  });

  it('mouse só passando (menos de 0,3 s) não abre', async () => {
    const user = await abrirExemplo();
    await user.hover(acorde('F7M/C'));
    passar(100);
    await user.unhover(acorde('F7M/C'));
    passar(1000);
    expect(cartao()).toBeNull();
  });

  it('modo Sanfona: descrição, teclado, trecho dos baixos e texto', async () => {
    const user = await abrirExemplo();
    await user.hover(acorde('F7M/C'));
    passar(350);
    const c = within(cartao()!);
    expect(c.getByText('Fá com sétima maior, baixo em Dó')).toBeInTheDocument();
    expect(c.getByRole('img', { name: 'Teclado: Dó, Mi, Fá, Lá' })).toBeInTheDocument();
    expect(c.getByRole('img', { name: 'Trecho dos baixos. Apertar: Baixo Dó, Maior Fá.' })).toBeInTheDocument();
    expect(c.getByText('Baixo Dó + Fá maior')).toBeInTheDocument();
    expect(c.queryByRole('img', { name: /^Violão/ })).toBeNull();
  });

  it('modo Violão: descrição, diagrama e tablatura', async () => {
    const user = await abrirExemplo();
    await user.click(screen.getByRole('button', { name: 'Violão' }));
    await user.hover(acorde('F7M/C'));
    passar(350);
    const c = within(cartao()!);
    expect(c.getByText('Fá com sétima maior, baixo em Dó')).toBeInTheDocument();
    expect(c.getByRole('img', { name: /^Violão, F7M\/C/ })).toBeInTheDocument();
    expect(c.getByText('x33210')).toBeInTheDocument();
    expect(c.queryByRole('img', { name: /^Teclado/ })).toBeNull();
  });

  it('usa as correções, nos dois instrumentos', async () => {
    await correcoesRepository.salvar('sanfona', 'Am7', {
      baixos: [{ row: 'baixo', note: 'A' }, { row: 'menor', note: 'A' }],
      teclas: [57, 60],
    });
    await correcoesRepository.salvar('violao', 'Am7', { cordas: [-1, 0, 2, 2, 1, 3], casaInicial: 1, pestana: null });
    const user = await abrirExemplo();
    await user.hover(acorde('Am7'));
    passar(350);
    expect(cartao()).toHaveTextContent('Baixo Lá + Lá menor');
    expect(within(cartao()!).getByRole('img', { name: 'Teclado: Lá, Dó' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Violão' }));
    await user.hover(acorde('Am7'));
    passar(350);
    expect(cartao()).toHaveTextContent('x02213');
  });

  it('Tab abre no acorde em foco, sem mouse; Esc e sair do foco fecham', async () => {
    const user = await abrirExemplo();
    const todos = within(folha()).getAllByRole('button');
    // Foco no último chip de "Acordes desta música": o próximo Tab é o primeiro acorde da cifra.
    act(() => [...document.querySelectorAll<HTMLElement>('.chip-acorde')].at(-1)!.focus());
    await user.tab();
    expect(todos[0]).toHaveFocus();
    expect(cartao()).not.toBeNull();
    expect(todos[0]).toHaveAttribute('aria-describedby', cartao()!.id);
    await user.keyboard('{Escape}');
    expect(cartao()).toBeNull();
    await user.tab();
    expect(todos[1]).toHaveAttribute('aria-describedby', cartao()!.id);
    act(() => todos[1].blur());
    expect(cartao()).toBeNull();
  });

  it('clicar continua abrindo o painel, e o cartão sai da frente', async () => {
    const user = await abrirExemplo();
    await user.hover(acorde('F7M/C'));
    passar(350);
    await user.click(acorde('F7M/C'));
    const painel = screen.getByRole('complementary', { name: 'Acorde selecionado' });
    expect(within(painel).getByRole('heading', { level: 2 })).toHaveTextContent('F7M/C');
    passar(1000);
    expect(cartao()).toBeNull();
  });

  it('toque (celular) não abre o cartão', async () => {
    await abrirExemplo();
    fireEvent.pointerOver(acorde('F7M/C'), { pointerType: 'touch' });
    passar(1000);
    expect(cartao()).toBeNull();
  });

  it('abrir e fechar não desenha a cifra de novo; um cartão por vez', async () => {
    const user = await abrirExemplo();
    const mudancas: MutationRecord[] = [];
    const obs = new MutationObserver((m) => mudancas.push(...m));
    obs.observe(folha(), { subtree: true, childList: true, characterData: true });
    await user.hover(acorde('F7M/C'));
    passar(350);
    await user.hover(acorde('Am7'));
    passar(350);
    expect(screen.getAllByRole('tooltip')).toHaveLength(1);
    expect(cartao()).toHaveTextContent('Am7');
    mudancas.push(...obs.takeRecords());
    obs.disconnect();
    expect(mudancas).toHaveLength(0);
  });
});

describe('posição do cartão', () => {
  const tela = { width: 1000, height: 700 };
  const cartaoTam = { width: 400, height: 200 };
  const em = (left: number, top: number) => posicaoDoCartao({ left, top, width: 40, height: 20 }, cartaoTam, tela);

  it('cabe: logo abaixo, com a setinha no meio do acorde', () => {
    const p = em(300, 100);
    expect(p).toMatchObject({ top: 130, acima: false });
    expect(p.left + p.seta).toBe(320);
  });

  it('perto do fim da tela: abre em cima', () => {
    const p = em(300, 600);
    expect(p.acima).toBe(true);
    expect(p.top + cartaoTam.height).toBe(590);
  });

  it('perto da borda direita: desloca para a esquerda, e a setinha continua no acorde', () => {
    const p = em(900, 100);
    expect(p.left + cartaoTam.width).toBe(992);
    expect(p.left + p.seta).toBe(920);
  });

  it('perto da borda esquerda: não sai da tela', () => {
    expect(em(0, 100).left).toBe(8);
  });
});
