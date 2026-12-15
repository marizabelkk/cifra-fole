import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../app/App';
import { SettingsProvider } from '../app/settings';
import { destinoSeguro } from './Entrar';
import { encerrarSessao, sessaoAtual, temSessao } from '../storage/sessao';
import { ANA, fakeApi, jaLogado, renovacaoQueAceita, respostaAuth, type Rota } from '../testes/fakeApi';

function renderEm(caminho: string) {
  return render(
    <SettingsProvider>
      <MemoryRouter initialEntries={[caminho]}>
        <AppRoutes />
      </MemoryRouter>
    </SettingsProvider>,
  );
}

function musicasNoAparelho(n: number) {
  const agora = '2026-01-01T00:00:00.000Z';
  localStorage.setItem(
    'cifrafole:musicas',
    JSON.stringify(
      Array.from({ length: n }, (_, i) => ({
        id: `local-${i}`,
        titulo: `Música ${i}`,
        artista: '',
        estilo: 'Forró',
        tom: 'C',
        texto: 'C\nLá',
        favorita: false,
        transposicao: 0,
        criadoEm: agora,
        atualizadoEm: agora,
        abertaEm: null,
      })),
    ),
  );
}

beforeEach(() => {
  localStorage.clear();
  encerrarSessao();
  // A tela de entrar já acorda o servidor ao abrir: nenhum teste pode ir à rede de verdade.
  fakeApi({});
});
afterEach(() => vi.unstubAllGlobals());

describe('destinoSeguro', () => {
  it('só aceita caminhos do próprio app', () => {
    expect(destinoSeguro('/musica/1/editar')).toBe('/musica/1/editar');
    expect(destinoSeguro(null)).toBe('/');
    expect(destinoSeguro('https://outro.site')).toBe('/');
    expect(destinoSeguro('//outro.site')).toBe('/');
    expect(destinoSeguro('/entrar')).toBe('/');
  });
});

describe('Tela /entrar', () => {
  it('mostra abas, "Continuar sem conta" e o aviso de que sem conta fica só no aparelho', () => {
    renderEm('/entrar');
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Cole a cifra.Bota o folepra cantar.');
    expect(screen.getByRole('tab', { name: 'Entrar' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('link', { name: 'Continuar sem conta' })).toHaveAttribute('href', '/');
    expect(screen.getByText('Sem conta, as músicas ficam salvas só neste aparelho.')).toBeInTheDocument();
  });

  it('entrar com senha errada mostra a mensagem do servidor', async () => {
    fakeApi({
      'POST /api/auth/login': () => ({
        status: 401,
        body: { codigo: 'credenciais_invalidas', mensagem: 'E-mail ou senha incorretos.' },
      }),
    });
    renderEm('/entrar');
    await userEvent.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com');
    await userEvent.type(screen.getByLabelText('Senha'), 'errada123');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('E-mail ou senha incorretos.');
    expect(temSessao()).toBe(false);
  });

  it('entrar leva de volta para onde estava, com o avatar e "Sair" no cabeçalho', async () => {
    fakeApi({
      'POST /api/auth/login': () => ({ status: 200, body: respostaAuth(1) }),
      'GET /api/musicas': () => ({ status: 200, body: [] }),
      'GET /api/correcoes': () => ({ status: 200, body: [] }),
      'GET /api/acordes-sabidos': () => ({ status: 200, body: [] }),
      'GET /api/configuracoes': () => ({ status: 204 }),
    });
    renderEm('/entrar?voltar=%2Facordes');
    await userEvent.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com');
    await userEvent.type(screen.getByLabelText('Senha'), 'segredo123');
    await userEvent.click(screen.getByRole('button', { name: 'Entrar' }));
    expect(await screen.findByRole('button', { name: 'Sair' })).toBeInTheDocument();
    expect(screen.getByText('Conectado como Ana.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Acordes' })).toHaveClass('active');
  });

  it('criar conta com "Levar as músicas" importa em lotes de 50 com barra de progresso', async () => {
    musicasNoAparelho(120);
    let liberar: () => void = () => {};
    const segundoLote = new Promise<void>((r) => (liberar = r));
    let lote = 0;
    const importar: Rota = async (c) => {
      lote++;
      if (lote === 2) await segundoLote; // segura para ver a barra no meio
      const n = (c.body as { musicas: unknown[] }).musicas.length;
      return { status: 200, body: { musicas: { importados: n, pulados: 0 } } };
    };
    const { de } = fakeApi({
      'POST /api/auth/cadastro': () => ({ status: 201, body: respostaAuth(1) }),
      'POST /api/auth/renovar': renovacaoQueAceita(),
      'POST /api/importar': importar,
      'GET /api/musicas': () => ({ status: 200, body: [] }),
      'GET /api/correcoes': () => ({ status: 200, body: [] }),
      'GET /api/acordes-sabidos': () => ({ status: 200, body: [] }),
      'GET /api/configuracoes': () => ({ status: 204 }),
    });
    renderEm('/entrar');
    await userEvent.click(screen.getByRole('tab', { name: 'Criar conta' }));
    const levar = screen.getByRole('checkbox', { name: /Levar as músicas deste aparelho para a minha conta/ });
    expect(levar).toBeChecked();
    expect(levar.closest('label')).toHaveTextContent('(120 músicas)');

    await userEvent.type(screen.getByLabelText('Nome'), 'Ana');
    await userEvent.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com');
    await userEvent.type(screen.getByLabelText('Senha'), 'segredo123');
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }));

    expect(await screen.findByText('Importando 50 de 120 músicas…')).toBeInTheDocument();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '50');
    await act(async () => liberar());
    // Terminou: vai para a biblioteca, logado.
    expect(await screen.findByRole('button', { name: 'Sair' })).toBeInTheDocument();
    expect(de('POST /api/importar').map((c) => (c.body as { musicas: unknown[] }).musicas.length)).toEqual([50, 50, 20]);
    expect(de('POST /api/auth/cadastro')[0].body).toEqual({ nome: 'Ana', email: 'ana@exemplo.com', senha: 'segredo123' });
    expect(sessaoAtual()?.usuario).toEqual(ANA);
  });

  it('criar conta sem marcar "Levar as músicas" não importa nada', async () => {
    musicasNoAparelho(3);
    const { de } = fakeApi({
      'POST /api/auth/cadastro': () => ({ status: 201, body: respostaAuth(1) }),
      'GET /api/musicas': () => ({ status: 200, body: [] }),
      'GET /api/correcoes': () => ({ status: 200, body: [] }),
      'GET /api/acordes-sabidos': () => ({ status: 200, body: [] }),
      'GET /api/configuracoes': () => ({ status: 204 }),
    });
    renderEm('/entrar');
    await userEvent.click(screen.getByRole('tab', { name: 'Criar conta' }));
    await userEvent.click(screen.getByRole('checkbox'));
    await userEvent.type(screen.getByLabelText('Nome'), 'Ana');
    await userEvent.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com');
    await userEvent.type(screen.getByLabelText('Senha'), 'segredo123');
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(await screen.findByRole('button', { name: 'Sair' })).toBeInTheDocument();
    expect(de('POST /api/importar')).toHaveLength(0);
  });

  it('se a importação cair, "Tentar de novo" continua', async () => {
    musicasNoAparelho(2);
    let falhar = true;
    fakeApi({
      'POST /api/auth/cadastro': () => ({ status: 201, body: respostaAuth(1) }),
      'POST /api/auth/renovar': renovacaoQueAceita(),
      'POST /api/importar': () =>
        falhar
          ? ((falhar = false), { status: 500, body: { codigo: 'erro_interno', mensagem: 'Erro no servidor.' } })
          : { status: 200, body: { musicas: { importados: 2, pulados: 0 } } },
      'GET /api/musicas': () => ({ status: 200, body: [] }),
      'GET /api/correcoes': () => ({ status: 200, body: [] }),
      'GET /api/acordes-sabidos': () => ({ status: 200, body: [] }),
      'GET /api/configuracoes': () => ({ status: 204 }),
    });
    renderEm('/entrar?aba=criar');
    await userEvent.type(screen.getByLabelText('Nome'), 'Ana');
    await userEvent.type(screen.getByLabelText('E-mail'), 'ana@exemplo.com');
    await userEvent.type(screen.getByLabelText('Senha'), 'segredo123');
    await userEvent.click(screen.getByRole('button', { name: 'Criar conta' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Erro no servidor.');
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByRole('button', { name: 'Sair' })).toBeInTheDocument();
  });

  it('quem já entrou e abre /entrar vai direto para o app', async () => {
    jaLogado();
    fakeApi({
      'POST /api/auth/renovar': renovacaoQueAceita(),
      'GET /api/musicas': () => ({ status: 200, body: [] }),
      'GET /api/correcoes': () => ({ status: 200, body: [] }),
      'GET /api/configuracoes': () => ({ status: 204 }),
    });
    renderEm('/entrar');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Sair' })).toBeInTheDocument());
  });
});
