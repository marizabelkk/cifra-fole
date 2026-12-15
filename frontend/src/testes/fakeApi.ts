/** API falsa para os testes: troca o `fetch` global por rotas escritas no teste. */
import { vi } from 'vitest';
import { CHAVE_SESSAO, encerrarSessao, type RespostaAuth, type Usuario } from '../storage/sessao';

export interface Chamada {
  method: string;
  path: string;
  query: URLSearchParams;
  body: unknown;
  auth: string | null;
}

export interface Resposta {
  status: number;
  body?: unknown;
}

export type Rota = (c: Chamada) => Resposta | Promise<Resposta>;

export function fakeApi(rotas: Record<string, Rota>) {
  const chamadas: Chamada[] = [];
  const fetchMock = vi.fn(async (url: string, init: RequestInit = {}) => {
    const u = new URL(url, 'http://api.test');
    // "O servidor está de pé?": responde que sim, sem contar como chamada do teste.
    if (u.pathname === '/actuator/health/liveness') return new Response('{"status":"UP"}', { status: 200 });
    const headers = new Headers(init.headers);
    const c: Chamada = {
      method: init.method ?? 'GET',
      path: u.pathname,
      query: u.searchParams,
      body: typeof init.body === 'string' ? JSON.parse(init.body) : undefined,
      auth: headers.get('Authorization'),
    };
    chamadas.push(c);
    const rota = rotas[`${c.method} ${c.path}`];
    const r = rota ? await rota(c) : { status: 404, body: { codigo: 'nao_encontrado', mensagem: 'Não encontrado.' } };
    return new Response(r.body === undefined ? null : JSON.stringify(r.body), {
      status: r.status,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  const de = (metodoECaminho: string) => chamadas.filter((c) => `${c.method} ${c.path}` === metodoECaminho);
  return { chamadas, fetchMock, de };
}

export const ANA: Usuario = { id: 'u-ana', nome: 'Ana', email: 'ana@exemplo.com' };

export function respostaAuth(n: number, usuario: Usuario = ANA): RespostaAuth {
  return {
    token: `token-${n}`,
    expiraEm: new Date(Date.now() + 15 * 60_000).toISOString(),
    refreshToken: `refresh-${n}`,
    usuario,
  };
}

/** Deixa a sessão como se a pessoa tivesse entrado antes (sem access token em memória). */
export function jaLogado(refreshToken = 'refresh-0', usuario: Usuario = ANA) {
  encerrarSessao();
  localStorage.setItem(CHAVE_SESSAO, JSON.stringify({ refreshToken, usuario }));
}

/** Renovação que sempre aceita, trocando o refresh token a cada vez. */
export function renovacaoQueAceita(): Rota {
  let n = 0;
  return () => ({ status: 200, body: respostaAuth(++n) });
}

export const NAO_AUTENTICADO: Resposta = {
  status: 401,
  body: { codigo: 'nao_autenticado', mensagem: 'Entre de novo.' },
};
export const SESSAO_INVALIDA: Resposta = {
  status: 401,
  body: { codigo: 'sessao_invalida', mensagem: 'Sua sessão terminou. Entre de novo.' },
};
