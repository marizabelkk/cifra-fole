/**
 * Chamadas à API do back-end (fase 2).
 *
 * `api()` põe o access token no cabeçalho. Se a resposta for 401, renova o token uma vez e
 * repete a chamada. Se a renovação for recusada, a sessão caiu: sai da conta e avisa
 * (o app leva para /entrar e o rascunho da música continua guardado).
 *
 * A renovação troca o refresh token (o usado deixa de valer, e reapresentá-lo derruba o
 * login). Por isso só uma renovação acontece por vez, também entre abas: a trava do
 * navegador (Web Locks) serializa as abas, e quem entra depois lê o refresh token novo.
 */
import {
  acessoValido,
  encerrarSessao,
  esquecerAcesso,
  guardarSessao,
  sessaoAtual,
  sessaoExpirou,
  type RespostaAuth,
} from './sessao';
import { ServidorForaDoAr, esperarServidor, esquecerServidor, servidorRespondeu } from './servidor';

export const API_URL = String(import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(
    public status: number,
    public codigo: string,
    mensagem: string,
  ) {
    super(mensagem);
    this.name = 'ApiError';
  }
}

const SEM_CONEXAO = 'Não foi possível falar com o servidor. Confira a internet e tente de novo.';
const DORMINDO = 'O servidor ainda não respondeu. Espere um minuto e tente de novo.';

/** Espera a API estar de pé (o servidor gratuito dorme sem uso). Ver `servidor.ts`. */
async function acordar(): Promise<void> {
  try {
    await esperarServidor(API_URL);
  } catch (e) {
    const dormindo = e instanceof ServidorForaDoAr && e.motivo === 'servidor_dormindo';
    throw new ApiError(0, dormindo ? 'servidor_dormindo' : 'sem_conexao', dormindo ? DORMINDO : SEM_CONEXAO);
  }
}

/** Começa a acordar o servidor sem esperar: quem abre a tela de entrar vai precisar dele. */
export function acordarServidor(): void {
  acordar().catch(() => {
    /* quem enviar o formulário recebe o erro */
  });
}

async function enviar(caminho: string, init: RequestInit = {}, token?: string): Promise<Response> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);
  await acordar();
  try {
    const res = await fetch(API_URL + caminho, { ...init, headers });
    servidorRespondeu();
    return res;
  } catch {
    esquecerServidor();
    throw new ApiError(0, 'sem_conexao', SEM_CONEXAO);
  }
}

async function erroDe(res: Response): Promise<ApiError> {
  try {
    const corpo = (await res.json()) as { codigo?: string; mensagem?: string };
    if (corpo && typeof corpo.codigo === 'string') {
      return new ApiError(res.status, corpo.codigo, corpo.mensagem || 'Algo deu errado. Tente de novo.');
    }
  } catch {
    /* corpo que não é o JSON de erro da API */
  }
  return new ApiError(res.status, 'erro_desconhecido', 'Algo deu errado. Tente de novo.');
}

async function corpoDe<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T;
  const texto = await res.text();
  return (texto ? JSON.parse(texto) : undefined) as T;
}

/** Login, cadastro: chamadas que não usam o token. */
async function auth(caminho: string, corpo: unknown): Promise<RespostaAuth> {
  const res = await enviar(caminho, { method: 'POST', body: JSON.stringify(corpo) });
  if (!res.ok) throw await erroDe(res);
  const r = await corpoDe<RespostaAuth>(res);
  guardarSessao(r);
  return r;
}

export function entrar(email: string, senha: string): Promise<RespostaAuth> {
  return auth('/api/auth/login', { email, senha });
}

export function cadastrar(nome: string, email: string, senha: string): Promise<RespostaAuth> {
  return auth('/api/auth/cadastro', { nome, email, senha });
}

/** Sai da conta: revoga a sessão no servidor (se der) e esquece o login aqui. */
export async function sair(): Promise<void> {
  const s = sessaoAtual();
  encerrarSessao();
  if (!s) return;
  try {
    await enviar('/api/auth/sair', { method: 'POST', body: JSON.stringify({ refreshToken: s.refreshToken }) });
  } catch {
    /* sem internet: o refresh token vence sozinho */
  }
}

/** Roda `f` com a trava entre abas, se o navegador tiver Web Locks. */
function comTrava<T>(f: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  return locks ? locks.request('cifrafole:renovar', f) : f();
}

let renovando: Promise<string> | null = null;

async function renovarAgora(tentativa = 0): Promise<string> {
  // Outra aba pode ter renovado enquanto esta esperava a trava e mandado o token novo.
  const pronto = acessoValido();
  if (pronto) return pronto;
  const s = sessaoAtual();
  if (!s) {
    sessaoExpirou();
    throw new ApiError(401, 'sessao_invalida', 'Sua sessão terminou. Entre de novo.');
  }
  const res = await enviar('/api/auth/renovar', {
    method: 'POST',
    body: JSON.stringify({ refreshToken: s.refreshToken }),
  });
  if (res.ok) {
    const r = await corpoDe<RespostaAuth>(res);
    // Saiu ou trocou de conta durante a renovação: não grava a sessão antiga por cima.
    if (sessaoAtual()?.usuario.id !== s.usuario.id) {
      throw new ApiError(401, 'sessao_invalida', 'Sua sessão terminou. Entre de novo.');
    }
    guardarSessao(r);
    return r.token;
  }
  const erro = await erroDe(res);
  if (res.status === 401) {
    // Sem Web Locks, outra aba pode ter trocado o refresh token ao mesmo tempo: tenta com o novo.
    const agora = sessaoAtual();
    if (tentativa === 0 && agora && agora.refreshToken !== s.refreshToken) return renovarAgora(1);
    sessaoExpirou();
  }
  throw erro;
}

/** Pede um access token novo. Chamadas ao mesmo tempo (nesta aba) esperam a mesma renovação. */
export function renovar(): Promise<string> {
  if (!renovando) {
    esquecerAcesso();
    renovando = comTrava(() => renovarAgora()).finally(() => {
      renovando = null;
    });
  }
  return renovando;
}

/** Chamada autenticada. Devolve o JSON da resposta (ou undefined em 204). */
export async function api<T>(caminho: string, init: RequestInit = {}): Promise<T> {
  const token = acessoValido() ?? (await renovar());
  let res = await enviar(caminho, init, token);
  if (res.status === 401) {
    const novo = await renovar();
    res = await enviar(caminho, init, novo);
    if (res.status === 401) {
      sessaoExpirou();
      throw await erroDe(res);
    }
  }
  if (!res.ok) throw await erroDe(res);
  return corpoDe<T>(res);
}

/** Chamada que vale com ou sem login: manda o token só se houver sessão. */
export async function apiAberta<T>(caminho: string): Promise<T> {
  if (sessaoAtual()) return api<T>(caminho);
  const res = await enviar(caminho);
  if (!res.ok) throw await erroDe(res);
  return corpoDe<T>(res);
}

/** Corpo JSON para `api()`. */
export function json(metodo: 'POST' | 'PUT', corpo: unknown): RequestInit {
  return { method: metodo, body: JSON.stringify(corpo) };
}
