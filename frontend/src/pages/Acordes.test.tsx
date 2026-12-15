import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../app/App';
import { SettingsProvider } from '../app/settings';
import { correcoesRepository } from '../storage/correcoesRepository';
import type { Song } from '../storage/songRepository';

function song(id: string, titulo: string, tom: string, acordes: string, transposicao = 0): Song {
  const agora = new Date().toISOString();
  return {
    id,
    titulo,
    artista: '',
    estilo: 'Forró',
    tom,
    texto: `${acordes}\nUma linha de letra cantada aqui`,
    favorita: false,
    transposicao,
    criadoEm: agora,
    atualizadoEm: agora,
    abertaEm: null,
  };
}

/**
 * D7 e F em 2 músicas; A#7 e Bb7 (enarmônicos) em 1 cada = 2;
 * "Outra" foi salva com +2: C e Bb7 contam como D e C7.
 */
const MUSICAS = [
  song('a', 'Asa', 'C', 'D7   G   F'),
  song('b', 'Xote', 'C', 'D7   Dm   F'),
  song('c', 'Outra', 'C', 'C   Bb7', 2),
  song('d', 'Sustenido', 'F#', 'A#7'),
  song('e', 'Bemol', 'F', 'Bb7'),
];

async function abrirAcordes(sabidos: string[] = []) {
  localStorage.setItem('cifrafole:musicas', JSON.stringify(MUSICAS));
  localStorage.setItem('cifrafole:acordes-sabidos', JSON.stringify(sabidos));
  render(
    <SettingsProvider>
      <MemoryRouter initialEntries={['/acordes']}>
        <AppRoutes />
      </MemoryRouter>
    </SettingsProvider>,
  );
  await screen.findByRole('heading', { name: 'Meus acordes' });
}

const grade = () => document.querySelector('.grade-acordes') as HTMLElement;
const nomesNaGrade = () =>
  within(grade())
    .getAllByRole('button', { name: /^Abrir o acorde/ })
    .map((b) => b.textContent);
const cardDe = (nome: string) => within(grade()).getByRole('button', { name: `Abrir o acorde ${nome}` }).closest('li')!;
const filtro = (nome: RegExp) => within(screen.getByRole('group', { name: 'Filtrar acordes' })).getByRole('button', { name: nome });

describe('aba Acordes', () => {
  beforeEach(() => localStorage.clear());

  it('aparece no cabeçalho, ao lado de Minhas músicas, e fica ativa na rota /acordes', async () => {
    await abrirAcordes();
    const nav = screen.getByRole('navigation', { name: 'Principal' });
    expect(within(nav).getByRole('link', { name: 'Minhas músicas' })).toHaveAttribute('href', '/');
    const aba = within(nav).getByRole('link', { name: 'Acordes' });
    expect(aba).toHaveAttribute('href', '/acordes');
    expect(aba).toHaveClass('active');
  });

  it('junta os acordes de todas as músicas, no tom salvo, mais usados primeiro', async () => {
    await abrirAcordes();
    expect(nomesNaGrade()).toEqual(['A♯7 / B♭7', 'D7', 'F', 'C7', 'D', 'Dm', 'G']);
    expect(screen.getByText(/de 7 acordes que você já sabe/)).toBeInTheDocument();
    expect(filtro(/^Para aprender · 7$/)).toHaveAttribute('aria-pressed', 'true');
    const card = cardDe('D7');
    expect(within(card).getByText('em 2 músicas')).toBeInTheDocument();
    expect(within(card).getByRole('link', { name: 'Asa' })).toHaveAttribute('href', '/musica/a');
    expect(within(card).getByRole('link', { name: 'Xote' })).toBeInTheDocument();
    expect(within(card).getByText('Ré com sétima')).toBeInTheDocument();
  });

  it('Aprenda primeiro mostra os 3 não marcados que aparecem em mais músicas', async () => {
    await abrirAcordes(['D7']);
    const bloco = screen.getByRole('region', { name: 'Aprenda primeiro' });
    expect(within(bloco).getAllByRole('button').map((b) => b.textContent)).toEqual(['A♯7 / B♭7', 'F', 'C7']);
  });

  it('marcar como aprendido tira o acorde de Para aprender, atualiza o progresso e salva', async () => {
    const user = userEvent.setup();
    await abrirAcordes();
    await user.click(screen.getByRole('button', { name: 'Marcar como aprendido: D7' }));
    expect(nomesNaGrade()).not.toContain('D7');
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
    expect(filtro(/^Já sei · 1$/)).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('cifrafole:acordes-sabidos')!)).toEqual(['D7']);

    await user.click(filtro(/^Já sei/));
    expect(nomesNaGrade()).toEqual(['D7']);
    await user.click(screen.getByRole('button', { name: 'Já sei D7, desmarcar' }));
    expect(screen.getByText('Nenhum acorde marcado como aprendido ainda.')).toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem('cifrafole:acordes-sabidos')!)).toEqual([]);
  });

  it('Já sei marcado em um nome enarmônico vale para o card inteiro', async () => {
    const user = userEvent.setup();
    await abrirAcordes(['Bb7']);
    expect(nomesNaGrade()).not.toContain('A♯7 / B♭7');
    await user.click(filtro(/^Todos · 7$/));
    expect(screen.getByRole('button', { name: 'Já sei A♯7 / B♭7, desmarcar' })).toBeInTheDocument();
  });

  it('mostra o desenho do instrumento escolhido (sanfona: teclado e baixos; violão: braço)', async () => {
    const user = userEvent.setup();
    await abrirAcordes();
    const card = () => cardDe('D7');
    expect(within(card()).getByRole('img', { name: /^Teclado:/ })).toBeInTheDocument();
    expect(within(card()).getByRole('img', { name: 'Trecho dos baixos. Apertar: Baixo Ré, Sétima Ré.' })).toBeInTheDocument();
    expect(within(card()).getByText(/Baixo Ré \+ Ré7/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Violão' }));
    expect(within(card()).getByRole('img', { name: /^Violão, D7/ })).toBeInTheDocument();
    expect(within(card()).queryByRole('img', { name: /^Teclado:/ })).toBeNull();
    expect(within(card()).queryByRole('img', { name: /^Trecho dos baixos/ })).toBeNull();
  });

  it('modo Sanfona: o trecho e o texto dos baixos usam a correção de quem toca', async () => {
    await correcoesRepository.salvar('sanfona', 'D7', {
      baixos: [{ row: 'contrabaixo', note: 'Bb' }, { row: 'maior', note: 'D' }],
      teclas: [60],
    });
    await abrirAcordes();
    const card = within(cardDe('D7'));
    expect(
      await card.findByRole('img', { name: 'Trecho dos baixos. Apertar: Contrabaixo Ré, Maior Ré.' }),
    ).toBeInTheDocument();
    expect(card.getByText(/Contrabaixo Ré \+ Ré maior/)).toBeInTheDocument();
  });

  it('clicar no nome abre o painel completo do acorde, e Esc fecha', async () => {
    const user = userEvent.setup();
    await abrirAcordes();
    await user.click(within(grade()).getByRole('button', { name: 'Abrir o acorde D7' }));
    const dialog = screen.getByRole('dialog', { name: 'Acorde D7' });
    expect(within(dialog).getByRole('heading', { level: 2 })).toHaveTextContent('D7');
    expect(within(dialog).getByRole('heading', { name: 'Mão esquerda · baixos' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('lista até 3 músicas e "e mais N"', async () => {
    localStorage.setItem(
      'cifrafole:musicas',
      JSON.stringify(['1', '2', '3', '4', '5'].map((i) => song(i, `Música ${i}`, 'C', 'C   G'))),
    );
    render(
      <SettingsProvider>
        <MemoryRouter initialEntries={['/acordes']}>
          <AppRoutes />
        </MemoryRouter>
      </SettingsProvider>,
    );
    await screen.findByRole('heading', { name: 'Meus acordes' });
    const card = cardDe('C');
    expect(within(card).getAllByRole('link')).toHaveLength(3);
    expect(within(card).getByText(/e mais 2/)).toBeInTheDocument();
  });
});
