import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../app/App';
import { SettingsProvider } from '../app/settings';
import { encerrarSessao } from '../storage/sessao';
import { fakeApi, jaLogado, renovacaoQueAceita, type Rota } from '../testes/fakeApi';
import { consultaDaMusica } from '../video/buscaYoutube';

const VIDEOS = [
  { youtubeId: 'dQw4w9WgXcQ', titulo: 'Xote <b>novo</b> & bom', canal: 'Canal A', miniatura: 'https://i.ytimg.com/a.jpg', duracao: '4:12' },
  { youtubeId: 'abcdefghij1', titulo: 'Outro', canal: 'Canal B', miniatura: null, duracao: null },
];

function abrir() {
  render(
    <SettingsProvider>
      <MemoryRouter initialEntries={['/nova']}>
        <AppRoutes />
      </MemoryRouter>
    </SettingsProvider>,
  );
}

function comBusca(busca: Rota) {
  jaLogado();
  return fakeApi({
    'POST /api/auth/renovar': renovacaoQueAceita(),
    'GET /api/correcoes': () => ({ status: 200, body: [] }),
    'GET /api/configuracoes': () => ({ status: 204 }),
    'GET /api/youtube/busca': busca,
  });
}

async function buscar() {
  await userEvent.type(screen.getByLabelText('Nome da música'), 'Meu xote');
  await userEvent.type(screen.getByLabelText('Artista'), 'Zé & Cia');
  await userEvent.click(screen.getByRole('button', { name: 'Buscar vídeo' }));
}

beforeEach(() => {
  localStorage.clear();
  encerrarSessao();
});
afterEach(() => {
  vi.unstubAllGlobals();
  delete window.YT;
});

it('a consulta é "título artista", só com título preenchido e no limite do servidor', () => {
  expect(consultaDaMusica('  Meu  xote ', ' Zé ')).toBe('Meu xote Zé');
  expect(consultaDaMusica(' ', 'Zé')).toBe('');
  expect(consultaDaMusica('a'.repeat(190), 'b'.repeat(190))).toHaveLength(200);
});

describe('com login', () => {
  it('só habilita com título, mostra os cards como texto e preenche o campo', async () => {
    const { de } = comBusca(() => ({ status: 200, body: VIDEOS }));
    abrir();
    expect(screen.getByRole('button', { name: 'Buscar vídeo' })).toBeDisabled();
    await buscar();

    const cards = within(await screen.findByRole('list', { name: 'Vídeos encontrados' })).getAllByRole('listitem');
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent('4:12');
    expect(cards[0]).toHaveTextContent('Xote <b>novo</b> & bom');
    expect(cards[0].querySelector('b')).toBeNull();
    expect(cards[0].querySelector('img')).toHaveAttribute('src', 'https://i.ytimg.com/a.jpg');
    expect(cards[1]).not.toHaveTextContent('Duração');
    expect(de('GET /api/youtube/busca').map((c) => c.query.get('q'))).toEqual(['Meu xote Zé & Cia']);

    const escolher = within(cards[0]).getByRole('button', { name: /Canal A/ });
    await userEvent.click(escolher);
    expect(screen.getByLabelText(/Link do YouTube/)).toHaveValue('https://youtu.be/dQw4w9WgXcQ');
    expect(escolher).toHaveAttribute('aria-pressed', 'true');
  });

  it('o play abre a prévia no player sem escolher o vídeo', async () => {
    const Player = vi.fn(function () {
      return { destroy: vi.fn() };
    });
    window.YT = { Player: Player as unknown as NonNullable<Window['YT']>['Player'] };
    comBusca(() => ({ status: 200, body: VIDEOS }));
    abrir();
    await buscar();
    await userEvent.click(await screen.findByRole('button', { name: 'Ver prévia de Outro' }));
    expect(Player).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ videoId: 'abcdefghij1' }));
    expect(screen.getByLabelText(/Link do YouTube/)).toHaveValue('');
    await userEvent.click(screen.getByRole('button', { name: 'Fechar vídeo' }));
    expect(screen.queryByRole('complementary', { name: 'Vídeo do YouTube' })).toBeNull();
  });

  it('carregando: avisa e não deixa buscar duas vezes', async () => {
    let responder = () => {};
    const espera = new Promise<void>((r) => (responder = r));
    comBusca(async () => {
      await espera;
      return { status: 200, body: [] };
    });
    abrir();
    await buscar();
    expect(screen.getByRole('button', { name: 'Buscando…' })).toBeDisabled();
    expect(screen.getByText('Procurando vídeos no YouTube…')).toBeInTheDocument();
    responder();
    expect(await screen.findByText(/Nenhum vídeo encontrado/)).toBeInTheDocument();
  });

  it.each([
    ['cota_youtube', 503, 'Busca de vídeos indisponível hoje. Cole o link manualmente.'],
    ['limite_buscas', 429, 'Você já fez 30 buscas nas últimas 24 horas. Cole o link manualmente.'],
  ])('%s: mostra a mensagem e o campo continua valendo', async (codigo, status, mensagem) => {
    comBusca(() => ({ status, body: { codigo, mensagem } }));
    abrir();
    await buscar();
    expect(await screen.findByRole('alert')).toHaveTextContent(mensagem);
    expect(screen.getByLabelText(/Link do YouTube/)).toBeEnabled();
  });

  it('erro de rede: mostra a mensagem e deixa tentar de novo', async () => {
    let cair = true;
    comBusca(() => {
      if (cair) throw new TypeError('Failed to fetch');
      return { status: 200, body: VIDEOS };
    });
    abrir();
    await buscar();
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível falar com o servidor.');
    cair = false;
    await userEvent.click(screen.getByRole('button', { name: 'Buscar vídeo' }));
    expect(await screen.findByRole('list', { name: 'Vídeos encontrados' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

it('sem login, abre a busca do YouTube em nova aba e não chama a API', async () => {
  const { fetchMock } = fakeApi({});
  abrir();
  expect(screen.getByRole('button', { name: 'Procurar no YouTube' })).toBeDisabled();
  await userEvent.type(screen.getByLabelText('Nome da música'), 'Meu xote');
  await userEvent.type(screen.getByLabelText('Artista'), 'Zé & Cia');
  const link = screen.getByRole('link', { name: /Procurar no YouTube/ });
  expect(link).toHaveAttribute('href', 'https://www.youtube.com/results?search_query=Meu%20xote%20Z%C3%A9%20%26%20Cia');
  expect(link).toHaveAttribute('target', '_blank');
  expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  expect(screen.queryByRole('button', { name: 'Buscar vídeo' })).toBeNull();
  expect(fetchMock).not.toHaveBeenCalled();
});
