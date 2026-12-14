import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../app/App';
import { SettingsProvider } from '../app/settings';
import { correcoesRepository } from '../storage/correcoesRepository';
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
    expect(JSON.parse(localStorage.getItem('cifrafole:correcoes')!)).toHaveProperty(['sanfona:Am7']);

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

const violaoDoPainel = (p: HTMLElement) => within(p).getByRole('img', { name: /^Violão, / });
const salvo = () => JSON.parse(localStorage.getItem('cifrafole:correcoes') ?? '{}');
const acordeNaCifra = (nome: RegExp) =>
  within(document.querySelector<HTMLElement>('.cifra')!).getByRole('button', { name: nome });

describe('Este acorde está errado? (violão)', () => {
  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('cifrafole:instrumento', 'violao');
  });

  it('põe e tira dedos, alterna ○/×, salva, vale em outra música e volta ao automático', async () => {
    const user = userEvent.setup();
    const { view } = await abrir('Am7\nla la la');
    const p = painel();
    expect(violaoDoPainel(p)).toHaveAccessibleName('Violão, Am7: x 0 2 0 1 0 (da 6ª para a 1ª corda)');

    await user.click(within(p).getByRole('button', { name: 'Este acorde está errado?' }));
    const editor = within(p).getByRole('group', { name: /^Corrigir o violão de Am7/ });

    // Acima do braço: × → ○ → ×.
    const sexta = () => within(editor).getByRole('button', { name: /^6ª corda \(Mi grave\): / });
    expect(sexta()).toHaveAccessibleName('6ª corda (Mi grave): não tocar. Alternar entre solta e não tocar');
    await user.click(sexta());
    expect(sexta()).toHaveAccessibleName('6ª corda (Mi grave): solta. Alternar entre solta e não tocar');
    await user.click(sexta());
    expect(sexta()).toHaveAccessibleName('6ª corda (Mi grave): não tocar. Alternar entre solta e não tocar');

    // Tocar na casa onde já tem dedo tira o dedo; tocar de novo põe.
    const re2 = within(editor).getByRole('button', { name: '4ª corda (Ré), casa 2' });
    expect(re2).toHaveAttribute('aria-pressed', 'true');
    await user.click(re2);
    expect(within(editor).getByRole('button', { name: '4ª corda (Ré), casa 2' })).toHaveAttribute('aria-pressed', 'false');
    await user.click(within(editor).getByRole('button', { name: '4ª corda (Ré), casa 2' }));

    // Um dedo por corda: Sol na casa 2 e Mi agudo na casa 3 (x 0 2 2 1 3).
    await user.click(within(editor).getByRole('button', { name: '3ª corda (Sol), casa 2' }));
    await user.click(within(editor).getByRole('button', { name: '1ª corda (Mi agudo), casa 1' }));
    await user.click(within(editor).getByRole('button', { name: '1ª corda (Mi agudo), casa 3' }));
    expect(within(editor).getByRole('button', { name: '1ª corda (Mi agudo), casa 1' })).toHaveAttribute('aria-pressed', 'false');
    await user.click(within(p).getByRole('button', { name: 'Salvar minha versão' }));

    expect(within(p).getByText('Sua versão')).toBeInTheDocument();
    expect(violaoDoPainel(p)).toHaveAccessibleName('Violão, Am7: x 0 2 2 1 3 (da 6ª para a 1ª corda)');
    expect(Object.keys(salvo())).toEqual(['violao:Am7']);
    expect(salvo()['violao:Am7']).toMatchObject({ instrumento: 'violao', cordas: [-1, 0, 2, 2, 1, 3], casaInicial: 1, pestana: null });

    // A sanfona do Am7 continua automática.
    await user.click(screen.getByRole('button', { name: 'Sanfona' }));
    expect(within(p).queryByText('Sua versão')).not.toBeInTheDocument();
    expect(within(p).getByText('Baixo Lá + botão Dó maior')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Violão' }));

    // Outra música com Am7: a correção vale lá também.
    view.unmount();
    await abrir('G Am7\nlá lá');
    await user.click(acordeNaCifra(/^Acorde Am7$/));
    const p2 = painel();
    expect(within(p2).getByText('Sua versão')).toBeInTheDocument();
    expect(violaoDoPainel(p2)).toHaveAccessibleName('Violão, Am7: x 0 2 2 1 3 (da 6ª para a 1ª corda)');

    await user.click(within(p2).getByRole('button', { name: 'Voltar ao automático' }));
    expect(within(p2).queryByText('Sua versão')).not.toBeInTheDocument();
    expect(violaoDoPainel(p2)).toHaveAccessibleName('Violão, Am7: x 0 2 0 1 0 (da 6ª para a 1ª corda)');
    expect(salvo()).toEqual({});
  });

  it('casa inicial ↑ ↓ e pestana', async () => {
    const user = userEvent.setup();
    await abrir('C\nla');
    const p = painel();
    await user.click(within(p).getByRole('button', { name: 'Este acorde está errado?' }));
    const casa = within(p).getByRole('group', { name: 'Casa inicial do desenho' });
    const diminuir = within(casa).getByRole('button', { name: 'Diminuir a casa inicial' });
    expect(diminuir).toBeDisabled();
    expect(within(casa).getByText('1ª')).toBeInTheDocument();

    // Sobe até a 3ª casa: os dedos que ficam fora do desenho saem (x 3 0 0 0 0).
    await user.click(within(casa).getByRole('button', { name: 'Aumentar a casa inicial' }));
    await user.click(within(casa).getByRole('button', { name: 'Aumentar a casa inicial' }));
    expect(within(casa).getByText('3ª')).toBeInTheDocument();
    expect(diminuir).toBeEnabled();
    expect(within(p).getByRole('button', { name: '5ª corda (Lá), casa 3' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(p).queryByRole('button', { name: '4ª corda (Ré), casa 2' })).toBeNull();

    // Pestana na 3ª casa, da 5ª à 1ª corda: as cordas soltas sob ela vão para a casa 3.
    await user.click(within(p).getByRole('checkbox', { name: 'Pestana' }));
    const pestana = within(p).getByRole('group', { name: 'Pestana' });
    expect(within(pestana).getByRole('combobox', { name: 'Casa' })).toHaveValue('3');
    expect(within(pestana).getByRole('combobox', { name: 'Da corda' })).toHaveValue('1');
    expect(within(pestana).getByRole('combobox', { name: 'Até a corda' })).toHaveValue('5');
    expect(within(p).getByText('x 3 3 3 3 3 · casas 3 a 7')).toBeInTheDocument();

    // Forma de Lá com pestana: x 3 5 5 5 3.
    for (const corda of ['4ª corda (Ré)', '3ª corda (Sol)', '2ª corda (Si)']) {
      await user.click(within(p).getByRole('button', { name: `${corda}, casa 5` }));
    }
    await user.click(within(p).getByRole('button', { name: 'Salvar minha versão' }));

    expect(violaoDoPainel(p)).toHaveAccessibleName('Violão, C: x 3 5 5 5 3 (da 6ª para a 1ª corda)');
    expect(salvo()['violao:C']).toMatchObject({
      cordas: [-1, 3, 5, 5, 5, 3],
      casaInicial: 3,
      pestana: { casa: 3, daCorda: 1, ateCorda: 5 },
    });
  });

  it('mudar a pestana pelas listas e cancelar não salva nada', async () => {
    const user = userEvent.setup();
    await abrir('F\nla');
    const p = painel();
    await user.click(within(p).getByRole('button', { name: 'Este acorde está errado?' }));
    if (!within(p).getByRole('checkbox', { name: 'Pestana' }).matches(':checked')) {
      await user.click(within(p).getByRole('checkbox', { name: 'Pestana' }));
    }
    const pestana = within(p).getByRole('group', { name: 'Pestana' });
    await user.selectOptions(within(pestana).getByRole('combobox', { name: 'Até a corda' }), '4');
    expect(within(pestana).getByRole('combobox', { name: 'Até a corda' })).toHaveValue('4');
    await user.click(within(p).getByRole('checkbox', { name: 'Pestana' }));
    expect(within(p).queryByRole('group', { name: 'Pestana' })).toBeNull();
    await user.click(within(p).getByRole('button', { name: 'Cancelar' }));
    expect(within(p).queryByText('Sua versão')).not.toBeInTheDocument();
    expect(localStorage.getItem('cifrafole:correcoes')).toBeNull();
  });
});

describe('a correção vale em qualquer música, também depois de transpor', () => {
  const BM7_VIOLAO = { cordas: [-1, 2, 4, 2, 3, 2], casaInicial: 2, pestana: { casa: 2, daCorda: 1, ateCorda: 5 } };
  const BM7_SANFONA = { baixos: [{ row: 'baixo' as const, note: 'B' }, { row: 'menor' as const, note: 'B' }], teclas: [] };

  beforeEach(() => localStorage.clear());

  it('Am7 transposto +2 vira Bm7 e usa as correções do Bm7 (violão e sanfona)', async () => {
    await correcoesRepository.salvar('violao', 'Bm7', BM7_VIOLAO);
    await correcoesRepository.salvar('sanfona', 'Bm7', BM7_SANFONA);
    const user = userEvent.setup();
    await abrir('Am7\nla');
    await user.click(screen.getByRole('button', { name: 'Subir meio tom' }));
    await user.click(screen.getByRole('button', { name: 'Subir meio tom' }));
    const p = painel();
    expect(acordeNaCifra(/^Acorde Bm7$/)).toBeInTheDocument();
    expect(within(p).getByText('Sua versão')).toBeInTheDocument();
    expect(within(p).getByText('Baixo Si + botão Si menor')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Violão' }));
    expect(within(p).getByText('Sua versão')).toBeInTheDocument();
    expect(violaoDoPainel(p)).toHaveAccessibleName('Violão, Bm7: x 2 4 2 3 2 (da 6ª para a 1ª corda)');
  });

  it('o mesmo acorde escrito de outro jeito depois de transpor (Bb7 ↔ A#7) usa a correção', async () => {
    await correcoesRepository.salvar('violao', 'Bb7', {
      cordas: [6, 8, 6, 7, 6, 6],
      casaInicial: 6,
      pestana: { casa: 6, daCorda: 0, ateCorda: 5 },
    });
    await correcoesRepository.salvar('sanfona', 'Bb7', BM7_SANFONA);
    const user = userEvent.setup();
    localStorage.setItem('cifrafole:instrumento', 'violao');
    // Correção salva como Bb7; Ab7 subindo dois semitons (tom Ré) é escrito A#7.
    await abrir('Ab7\nla');
    await user.click(screen.getByRole('button', { name: 'Subir meio tom' }));
    await user.click(screen.getByRole('button', { name: 'Subir meio tom' }));
    const p = painel();
    expect(acordeNaCifra(/^Acorde A(#|♯)7$/)).toBeInTheDocument();
    expect(within(p).getByText('Sua versão')).toBeInTheDocument();
    expect(violaoDoPainel(p)).toHaveAccessibleName(/: 6 8 6 7 6 6 /);

    await user.click(screen.getByRole('button', { name: 'Sanfona' }));
    expect(within(p).getByText('Sua versão')).toBeInTheDocument();
    expect(within(p).getByText('Baixo Si + botão Si menor')).toBeInTheDocument();
  });
});
