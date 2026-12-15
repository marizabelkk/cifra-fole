import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api, entrar, sair } from './api';
import { acordesRepository } from './acordesRepository';
import { configuracoesRepository } from './configuracoesRepository';
import { correcoesRepository } from './correcoesRepository';
import { aoExpirarSessao, encerrarSessao, sessaoAtual, temSessao } from './sessao';
import { songRepository } from './songRepository';
import {
  ANA,
  NAO_AUTENTICADO,
  SESSAO_INVALIDA,
  fakeApi,
  jaLogado,
  renovacaoQueAceita,
  respostaAuth,
} from '../testes/fakeApi';

beforeEach(() => {
  localStorage.clear();
  encerrarSessao();
});
afterEach(() => vi.unstubAllGlobals());

describe('login', () => {
  it('entrar guarda o refresh token no aparelho e usa o access token nas chamadas', async () => {
    const { de } = fakeApi({
      'POST /api/auth/login': () => ({ status: 200, body: respostaAuth(1) }),
      'GET /api/eu': () => ({ status: 200, body: ANA }),
    });
    await entrar('ana@exemplo.com', 'segredo123');
    expect(sessaoAtual()).toEqual({ refreshToken: 'refresh-1', usuario: ANA });
    // O access token não vai para o localStorage.
    expect(JSON.stringify({ ...localStorage })).not.toContain('token-1');

    await api('/api/eu');
    expect(de('GET /api/eu')[0].auth).toBe('Bearer token-1');
    expect(de('POST /api/auth/renovar')).toHaveLength(0);
  });

  it('credenciais erradas viram ApiError com a mensagem do servidor, sem sessão', async () => {
    fakeApi({
      'POST /api/auth/login': () => ({
        status: 401,
        body: { codigo: 'credenciais_invalidas', mensagem: 'E-mail ou senha incorretos.' },
      }),
    });
    await expect(entrar('ana@exemplo.com', 'errada123')).rejects.toMatchObject({
      codigo: 'credenciais_invalidas',
      message: 'E-mail ou senha incorretos.',
    });
    expect(temSessao()).toBe(false);
  });

  it('sair revoga o refresh token no servidor e esquece a sessão', async () => {
    jaLogado('refresh-7');
    const { de } = fakeApi({ 'POST /api/auth/sair': () => ({ status: 204 }) });
    await sair();
    expect(temSessao()).toBe(false);
    expect(de('POST /api/auth/sair')[0].body).toEqual({ refreshToken: 'refresh-7' });
  });
});

describe('renovação do token', () => {
  it('sem access token em memória (aba nova), renova antes da primeira chamada', async () => {
    jaLogado('refresh-0');
    const { chamadas } = fakeApi({
      'POST /api/auth/renovar': renovacaoQueAceita(),
      'GET /api/musicas': () => ({ status: 200, body: [] }),
    });
    await api('/api/musicas');
    expect(chamadas.map((c) => `${c.method} ${c.path}`)).toEqual(['POST /api/auth/renovar', 'GET /api/musicas']);
    expect(chamadas[0].body).toEqual({ refreshToken: 'refresh-0' });
    expect(chamadas[1].auth).toBe('Bearer token-1');
    expect(sessaoAtual()?.refreshToken).toBe('refresh-1');
  });

  it('no 401, renova uma vez e repete a chamada', async () => {
    jaLogado();
    let primeira = true;
    const { de } = fakeApi({
      'POST /api/auth/renovar': renovacaoQueAceita(),
      'GET /api/musicas': (c) => {
        // O primeiro token "venceu" no servidor.
        if (c.auth === 'Bearer token-1' && primeira) {
          primeira = false;
          return NAO_AUTENTICADO;
        }
        return { status: 200, body: [{ id: 'm1' }] };
      },
    });
    await expect(api('/api/musicas')).resolves.toEqual([{ id: 'm1' }]);
    expect(de('POST /api/auth/renovar')).toHaveLength(2);
    expect(de('GET /api/musicas').map((c) => c.auth)).toEqual(['Bearer token-1', 'Bearer token-2']);
  });

  it('várias chamadas ao mesmo tempo esperam uma renovação só (o refresh token não é reusado)', async () => {
    jaLogado();
    const { de } = fakeApi({
      'POST /api/auth/renovar': renovacaoQueAceita(),
      'GET /api/musicas': () => ({ status: 200, body: [] }),
      'GET /api/correcoes': () => ({ status: 200, body: [] }),
      'GET /api/acordes-sabidos': () => ({ status: 200, body: [] }),
    });
    await Promise.all([api('/api/musicas'), api('/api/correcoes'), api('/api/acordes-sabidos')]);
    expect(de('POST /api/auth/renovar')).toHaveLength(1);
  });

  it('com a trava do navegador, renova uma aba por vez e a segunda usa o refresh token novo', async () => {
    // Simula outra aba: ela renova enquanto esta espera a trava e grava o refresh novo.
    jaLogado('refresh-0');
    const fila: Promise<unknown>[] = [];
    const locks = {
      request: vi.fn((_nome: string, f: () => Promise<unknown>) => {
        const vez = (fila.at(-1) ?? Promise.resolve()).then(f, f);
        fila.push(vez.catch(() => {}));
        return vez;
      }),
    };
    vi.stubGlobal('navigator', { ...navigator, locks });
    const { de } = fakeApi({
      'POST /api/auth/renovar': renovacaoQueAceita(),
      'GET /api/musicas': () => ({ status: 200, body: [] }),
    });
    // "Outra aba" segura a trava e troca o refresh token antes desta.
    const outraAba = locks.request('cifrafole:renovar', async () => {
      localStorage.setItem('cifrafole:sessao', JSON.stringify({ refreshToken: 'refresh-da-outra-aba', usuario: ANA }));
    });
    await Promise.all([outraAba, api('/api/musicas')]);
    expect(locks.request).toHaveBeenCalledTimes(2);
    expect(de('POST /api/auth/renovar').map((c) => c.body)).toEqual([{ refreshToken: 'refresh-da-outra-aba' }]);
  });

  it('se a renovação for recusada, sai da conta e avisa (para ir a /entrar)', async () => {
    jaLogado();
    const expirou = vi.fn();
    const parar = aoExpirarSessao(expirou);
    fakeApi({
      'POST /api/auth/renovar': () => SESSAO_INVALIDA,
      'GET /api/musicas': () => NAO_AUTENTICADO,
    });
    await expect(api('/api/musicas')).rejects.toMatchObject({ status: 401, codigo: 'sessao_invalida' });
    expect(temSessao()).toBe(false);
    expect(expirou).toHaveBeenCalledTimes(1);
    parar();
  });

  it('sem internet, não sai da conta', async () => {
    jaLogado();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    const erro = (await api('/api/musicas').catch((e: unknown) => e)) as ApiError;
    expect(erro).toBeInstanceOf(ApiError);
    expect(erro.codigo).toBe('sem_conexao');
    expect(temSessao()).toBe(true);
  });
});

describe('repositórios: aparelho sem login, API com login', () => {
  it('sem login, songRepository usa o localStorage e não chama a API', async () => {
    const { fetchMock } = fakeApi({});
    const lista = await songRepository.listar();
    expect(lista).toHaveLength(1); // a música de exemplo
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('com login, cada repositório chama a API (com o símbolo do acorde na query)', async () => {
    jaLogado();
    const musica = { id: 'm1', titulo: 'Da conta' };
    const { de } = fakeApi({
      'POST /api/auth/renovar': renovacaoQueAceita(),
      'GET /api/musicas': () => ({ status: 200, body: [musica] }),
      'GET /api/musicas/m1': () => ({ status: 200, body: musica }),
      'PUT /api/acordes-sabidos': () => ({ status: 204 }),
      'PUT /api/correcoes/violao': (c) => ({ status: 200, body: { instrumento: 'violao', simbolo: c.query.get('simbolo'), ...(c.body as object) } }),
      'GET /api/configuracoes': () => ({ status: 204 }),
    });
    expect(await songRepository.listar()).toEqual([musica]);
    expect(await songRepository.buscar('m1')).toEqual(musica);
    expect(await songRepository.buscar('nao-existe')).toBeNull();

    await acordesRepository.marcar('F♯m');
    expect(de('PUT /api/acordes-sabidos')[0].query.get('simbolo')).toBe('F#m');

    const salva = await correcoesRepository.salvar('violao', 'F7M/C', { cordas: [-1, 3, 3, 2, 1, 0], casaInicial: 1, pestana: null });
    expect(de('PUT /api/correcoes/violao')[0].query.get('simbolo')).toBe('F7M/C');
    expect(salva.simbolo).toBe('F7M/C');

    expect(await configuracoesRepository.buscar()).toBeNull(); // 204: a conta ainda não tem
    expect(localStorage.getItem('cifrafole:musicas')).toBeNull(); // nada foi para o aparelho
  });

  it('ao sair, volta a ler as músicas do aparelho, que não foram apagadas', async () => {
    await songRepository.criar({ titulo: 'Do aparelho', artista: '', estilo: 'Forró', tom: 'C', texto: 'C' });
    jaLogado();
    fakeApi({
      'POST /api/auth/renovar': renovacaoQueAceita(),
      'GET /api/musicas': () => ({ status: 200, body: [] }),
      'POST /api/auth/sair': () => ({ status: 204 }),
    });
    expect(await songRepository.listar()).toEqual([]);
    await sair();
    expect((await songRepository.listar()).map((s) => s.titulo)).toContain('Do aparelho');
  });
});
