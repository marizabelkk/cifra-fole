import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes, VigiaSessao } from '../app/App';
import { SettingsProvider } from '../app/settings';
import { encerrarSessao, temSessao } from '../storage/sessao';
import type { Song } from '../storage/songRepository';
import {
  NAO_AUTENTICADO,
  SESSAO_INVALIDA,
  fakeApi,
  jaLogado,
  renovacaoQueAceita,
  respostaAuth,
} from '../testes/fakeApi';

function renderEm(caminho: string) {
  return render(
    <SettingsProvider>
      <MemoryRouter initialEntries={[caminho]}>
        <VigiaSessao />
        <AppRoutes />
      </MemoryRouter>
    </SettingsProvider>,
  );
}

const DA_CONTA: Song = {
  id: 'm1',
  titulo: 'Xote da conta',
  artista: '',
  estilo: 'Xote',
  tom: 'C',
  texto: 'C  G\nLá lá',
  favorita: false,
  transposicao: 0,
  criadoEm: '2026-01-01T00:00:00Z',
  atualizadoEm: '2026-01-01T00:00:00Z',
  abertaEm: null,
  youtubeId: null,
};

beforeEach(() => {
  localStorage.clear();
  encerrarSessao();
});
afterEach(() => vi.unstubAllGlobals());

describe('rascunho da música', () => {
  it('o que foi digitado e não salvo volta ao abrir a tela de novo, e dá para descartar', async () => {
    const { unmount } = renderEm('/nova');
    await userEvent.type(screen.getByLabelText('Nome da música'), 'Baião novo');
    await userEvent.type(screen.getByLabelText('Cifra'), 'Am  E7');
    unmount();

    renderEm('/nova');
    expect(await screen.findByText('Recuperamos o que você estava escrevendo e ainda não foi salvo.')).toBeInTheDocument();
    expect(screen.getByLabelText('Nome da música')).toHaveValue('Baião novo');
    expect(screen.getByLabelText('Cifra')).toHaveValue('Am  E7');

    await userEvent.click(screen.getByRole('button', { name: 'Descartar' }));
    expect(screen.getByLabelText('Nome da música')).toHaveValue('');
    expect(localStorage.getItem('cifrafole:rascunho:nova')).toBeNull();
  });

  it('salvar apaga o rascunho', async () => {
    renderEm('/nova');
    await userEvent.type(screen.getByLabelText('Nome da música'), 'Baião novo');
    await userEvent.type(screen.getByLabelText('Cifra'), 'Am  E7');
    expect(localStorage.getItem('cifrafole:rascunho:nova')).not.toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Salvar e abrir música' }));
    expect(await screen.findByRole('heading', { name: 'Baião novo' })).toBeInTheDocument();
    expect(localStorage.getItem('cifrafole:rascunho:nova')).toBeNull();
  });

  it('se a sessão cair ao salvar, vai para /entrar e, depois de entrar, a edição volta', async () => {
    jaLogado();
    let sessaoViva = true;
    const renovar = renovacaoQueAceita();
    fakeApi({
      'POST /api/auth/renovar': (c) => (sessaoViva ? renovar(c) : SESSAO_INVALIDA),
      'POST /api/auth/login': () => ({ status: 200, body: respostaAuth(9) }),
      'GET /api/musicas/m1': () => ({ status: 200, body: DA_CONTA }),
      'PUT /api/musicas/m1': () => {
        // O token venceu e o refresh token foi revogado (ex.: saiu em outro aparelho).
        sessaoViva = false;
        return NAO_AUTENTICADO;
      },
      'GET /api/correcoes': () => ({ status: 200, body: [] }),
      'GET /api/configuracoes': () => ({ status: 204 }),
    });

    renderEm('/musica/m1/editar');
    const cifra = await screen.findByLabelText('Cifra');
    await userEvent.type(cifra, '\nF  C\nVerso novo');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar alterações' }));

    expect(await screen.findByText(/Sua sessão terminou. Entre de novo para continuar./)).toHaveTextContent(
      'O que você estava escrevendo continua guardado.',
    );
    expect(temSessao()).toBe(false);
    expect(JSON.parse(localStorage.getItem('cifrafole:rascunho:m1')!).texto).toContain('Verso novo');

    sessaoViva = true;
    await userEvent.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com');
    await userEvent.type(screen.getByLabelText('Senha'), 'segredo123');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));

    expect(await screen.findByText('Recuperamos o que você estava escrevendo e ainda não foi salvo.')).toBeInTheDocument();
    expect(screen.getByLabelText('Cifra')).toHaveValue('C  G\nLá lá\nF  C\nVerso novo');
  });
});
