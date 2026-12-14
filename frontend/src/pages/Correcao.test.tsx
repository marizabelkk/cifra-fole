import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../app/App';
import { SettingsProvider } from '../app/settings';
import { songRepository } from '../storage/songRepository';

async function abrir(texto: string) {
  const song = await songRepository.criar({ titulo: 'Teste', artista: '', estilo: 'Forró', tom: 'C', texto });
  const view = render(
    <SettingsProvider>
      <MemoryRouter initialEntries={[`/musica/${song.id}`]}>
        <AppRoutes />
      </MemoryRouter>
    </SettingsProvider>,
  );
  await screen.findByRole('heading', { name: 'Teste' });
  return { song, view };
}

const painel = () => screen.getByRole('complementary', { name: 'Acorde selecionado' });

describe('Este acorde está errado?', () => {
  beforeEach(() => localStorage.clear());

  it('marca outro botão, salva, vale em outra música e volta ao automático', async () => {
    const user = userEvent.setup();
    const { view } = await abrir('Am7\nla la la');
    const p = painel();
    expect(within(p).getByText('Baixo Lá + botão Dó maior')).toBeInTheDocument();

    await user.click(within(p).getByRole('button', { name: 'Este acorde está errado?' }));
    // Tira o botão Dó maior e marca o Lá menor.
    await user.click(within(p).getByRole('button', { name: 'Maior Dó' }));
    await user.click(within(p).getByRole('button', { name: 'Menor Lá' }));
    // Tira o Sol do teclado.
    await user.click(within(p).getByRole('button', { name: 'Tecla Sol 4' }));
    await user.click(within(p).getByRole('button', { name: 'Salvar minha versão' }));

    expect(within(p).getByText('Sua versão')).toBeInTheDocument();
    expect(within(p).getByText('Baixo Lá + botão Lá menor')).toBeInTheDocument();
    expect(within(p).getByRole('img', { name: 'Teclado: Lá, Dó, Mi' })).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('cifrafole:correcoes')!)).toHaveProperty('Am7');

    // Outra música com Am7: a correção vale lá também.
    view.unmount();
    await abrir('G Am7\nlá lá');
    await user.click(within(document.querySelector<HTMLElement>('.cifra')!).getByRole('button', { name: 'Acorde Am7' }));
    const p2 = painel();
    expect(within(p2).getByText('Sua versão')).toBeInTheDocument();

    await user.click(within(p2).getByRole('button', { name: 'Voltar ao automático' }));
    expect(within(p2).queryByText('Sua versão')).not.toBeInTheDocument();
    expect(within(p2).getByText('Baixo Lá + botão Dó maior')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('cifrafole:correcoes')!)).toEqual({});
  });

  it('cancelar não salva nada', async () => {
    const user = userEvent.setup();
    await abrir('C\nla');
    const p = painel();
    await user.click(within(p).getByRole('button', { name: 'Este acorde está errado?' }));
    await user.click(within(p).getByRole('button', { name: 'Menor Lá' }));
    await user.click(within(p).getByRole('button', { name: 'Cancelar' }));
    expect(within(p).queryByText('Sua versão')).not.toBeInTheDocument();
    expect(localStorage.getItem('cifrafole:correcoes')).toBeNull();
  });
});
