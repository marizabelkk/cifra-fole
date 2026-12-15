import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../app/App';
import { SettingsProvider } from '../app/settings';
import { songRepository } from '../storage/songRepository';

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
  return song;
}

const painel = () => screen.getByRole('complementary', { name: 'Acorde selecionado' });
const depois = () => within(painel()).queryByLabelText(/^Depois:/);

describe('tela da música', () => {
  beforeEach(() => localStorage.clear());

  it('abre a música de exemplo com o primeiro acorde selecionado', async () => {
    await abrirExemplo();
    expect(within(painel()).getByRole('heading', { level: 2 })).toHaveTextContent('C');
    expect(within(painel()).getByText('Baixo Dó + botão Dó maior')).toBeInTheDocument();
  });

  it('mostra o próximo acorde (Depois)', async () => {
    await abrirExemplo();
    expect(depois()).toHaveAccessibleName('Depois: C4');
  });

  it('modo Sanfona (padrão): clicar num acorde mostra teclado e baixos, sem o violão', async () => {
    const user = userEvent.setup();
    await abrirExemplo();
    const botoes = screen.getAllByRole('button', { name: 'Acorde F7M/C' });
    await user.click(botoes[0]);
    const p = painel();
    expect(within(p).getByRole('heading', { level: 2 })).toHaveTextContent('F7M/C');
    expect(within(p).getByText('Fá com sétima maior, baixo em Dó')).toBeInTheDocument();
    expect(within(p).getByText('Baixo Dó + botão Fá maior')).toBeInTheDocument();
    expect(within(p).getByRole('img', { name: 'Teclado: Dó, Mi, Fá, Lá' })).toBeInTheDocument();
    expect(within(p).getByText(/^Mi: só a mão direita toca/)).toBeInTheDocument();
    expect(within(p).queryByRole('img', { name: /Violão/ })).toBeNull();
    expect(depois()).toHaveAccessibleName('Depois: C');
  });

  it('só a ocorrência clicada fica destacada, e o clique funciona com a música parada', async () => {
    const user = userEvent.setup();
    await abrirExemplo();
    const folha = document.querySelector('.cifra') as HTMLElement;
    const botoes = within(folha).getAllByRole('button', { name: 'Acorde F7M/C' });
    expect(botoes.length).toBeGreaterThan(2);
    await user.click(botoes[1]);
    expect(botoes[1]).toHaveAttribute('aria-pressed', 'true');
    expect(botoes[0]).toHaveAttribute('aria-pressed', 'false');
    // A letra não fica em negrito.
    expect(document.querySelectorAll('.cifra-letra.is-atual')).toHaveLength(0);
  });

  it('modo Violão: só o braço do violão, e a escolha fica salva', async () => {
    const user = userEvent.setup();
    await abrirExemplo();
    await user.click(screen.getByRole('button', { name: 'Violão' }));
    await user.click(screen.getAllByRole('button', { name: 'Acorde F7M/C' })[0]);
    const p = painel();
    expect(within(p).getByRole('img', { name: /Violão, F7M\/C: x 3 3 2 1 0/ })).toBeInTheDocument();
    expect(within(p).queryByRole('img', { name: /^Teclado/ })).toBeNull();
    expect(within(p).queryByText('Baixo Dó + botão Fá maior')).toBeNull();
    expect(screen.getByRole('button', { name: 'Violão' })).toHaveAttribute('aria-pressed', 'true');
    expect(localStorage.getItem('cifrafole:instrumento')).toBe('violao');
  });

  it('transpor de C para D atualiza a cifra e o painel', async () => {
    const user = userEvent.setup();
    const song = await abrirExemplo();
    await user.click(screen.getAllByRole('button', { name: 'Acorde G/B' })[0]);
    await user.click(screen.getByRole('button', { name: 'Subir meio tom' }));
    await user.click(screen.getByRole('button', { name: 'Subir meio tom' }));

    expect(screen.getByRole('group', { name: 'Tom' })).toHaveTextContent('Tom D');
    expect(screen.queryAllByRole('button', { name: 'Acorde G/B' })).toHaveLength(0);
    expect(screen.getAllByRole('button', { name: 'Acorde A/C#' }).length).toBeGreaterThan(0);
    expect(within(painel()).getByText('Contrabaixo Dó♯ + botão Lá maior')).toBeInTheDocument();
    expect(within(painel()).getByText('Ou baixo Dó♯.')).toBeInTheDocument();

    // A transposição fica salva na música.
    expect((await songRepository.buscar(song.id))!.transposicao).toBe(2);
  });
});
