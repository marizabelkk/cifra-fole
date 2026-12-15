import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../app/App';
import { SettingsProvider } from '../app/settings';
import { encerrarSessao } from '../storage/sessao';
import type { Song } from '../storage/songRepository';
import { fakeApi, jaLogado, renovacaoQueAceita } from '../testes/fakeApi';

function song(id: string, titulo: string, artista: string): Song {
  const agora = new Date().toISOString();
  return {
    id,
    titulo,
    artista,
    estilo: 'Forró',
    tom: 'C',
    texto: 'C   G\nUma linha de letra',
    favorita: false,
    transposicao: 0,
    criadoEm: agora,
    atualizadoEm: agora,
    abertaEm: null,
  };
}

const MUSICAS = [
  song('1', 'Primeira', 'Natan'),
  song('2', 'Segunda', 'natan'),
  song('3', 'Terceira', ' Nátan '),
  song('4', 'De outro', 'Flávio José'),
  song('5', 'Sem artista', ''),
];

function abrir(...caminhos: string[]) {
  render(
    <SettingsProvider>
      <MemoryRouter initialEntries={caminhos}>
        <AppRoutes />
      </MemoryRouter>
    </SettingsProvider>,
  );
}

const card = (titulo: string) => screen.getByRole('link', { name: titulo }).closest('li')!;

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem('cifrafole:musicas', JSON.stringify(MUSICAS));
});
afterEach(() => {
  encerrarSessao();
  vi.unstubAllGlobals();
});

describe('página do artista', () => {
  it('mostra todas as músicas dele, juntando maiúsculas, acentos e espaços, com o total', async () => {
    abrir('/artista/NATAN');
    expect(await screen.findByText('3 músicas de Natan')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1, name: 'Natan' })).toBeInTheDocument();
    expect(document.querySelectorAll('.card-musica')).toHaveLength(3);
    expect(screen.queryByRole('link', { name: 'De outro' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Segunda' })).toHaveAttribute('href', '/musica/2');
  });

  it('uma música: total no singular, com acento no endereço', async () => {
    abrir('/artista/Fl%C3%A1vio%20Jos%C3%A9');
    expect(await screen.findByText('1 música de Flávio José')).toBeInTheDocument();
  });

  it('artista sem músicas: aviso e caminho para a biblioteca', async () => {
    abrir('/artista/Ninguém');
    expect(await screen.findByText('Nenhuma música salva de Ninguém.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Ver minhas músicas' })).toHaveAttribute('href', '/');
    expect(document.querySelectorAll('.card-musica')).toHaveLength(0);
  });

  it('favoritar funciona como na biblioteca', async () => {
    const user = userEvent.setup();
    abrir('/artista/Natan');
    await user.click(await screen.findByRole('button', { name: 'Favoritar Primeira' }));
    expect(await screen.findByRole('button', { name: 'Tirar Primeira das favoritas' })).toBeInTheDocument();
  });

  it('com login, usa as músicas da conta', async () => {
    jaLogado();
    fakeApi({
      'POST /api/auth/renovar': renovacaoQueAceita(),
      'GET /api/musicas': () => ({ status: 200, body: [song('n1', 'Da nuvem', 'Natan')] }),
      'GET /api/correcoes': () => ({ status: 200, body: [] }),
      'GET /api/configuracoes': () => ({ status: 204 }),
    });
    abrir('/artista/natan');
    expect(await screen.findByText('1 música de Natan')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Da nuvem' })).toBeInTheDocument();
  });
});

describe('links para o artista', () => {
  it('na biblioteca, e o botão Voltar retorna para ela', async () => {
    const user = userEvent.setup();
    abrir('/');
    await screen.findByRole('link', { name: 'Primeira' });
    expect(within(card('De outro')).getByRole('link', { name: 'Flávio José' })).toBeInTheDocument();
    expect(within(card('Sem artista')).getAllByRole('link')).toHaveLength(1);
    await user.click(within(card('Primeira')).getByRole('link', { name: 'Natan' }));
    expect(await screen.findByText('3 músicas de Natan')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(await screen.findByRole('heading', { name: 'Minhas músicas' })).toBeInTheDocument();
  });

  it('aberta direto pelo endereço, Voltar leva para a biblioteca', async () => {
    const user = userEvent.setup();
    abrir('/artista/Natan');
    await user.click(await screen.findByRole('button', { name: 'Voltar' }));
    expect(await screen.findByRole('heading', { name: 'Minhas músicas' })).toBeInTheDocument();
  });

  it('na tela da música', async () => {
    abrir('/musica/4');
    await screen.findByRole('heading', { name: 'De outro' });
    expect(screen.getByRole('link', { name: 'Flávio José' })).toHaveAttribute('href', '/artista/Fl%C3%A1vio%20Jos%C3%A9');
  });

  it('na aba Acordes: "Título · Artista"', async () => {
    abrir('/acordes');
    await screen.findByRole('heading', { name: 'Meus acordes' });
    const grade = within(document.querySelector('.grade-acordes') as HTMLElement);
    const c = grade.getByRole('button', { name: 'Abrir o acorde C' }).closest('li')!;
    expect(c).toHaveTextContent(/Primeira · Natan/);
    expect(within(c).getAllByRole('link', { name: 'Natan' })[0]).toHaveAttribute('href', '/artista/Natan');
  });
});
