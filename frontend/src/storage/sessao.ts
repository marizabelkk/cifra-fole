/**
 * Sessão de login (fase 2).
 *
 * - O refresh token e os dados da conta ficam no localStorage (`cifrafole:sessao`), então
 *   todas as abas compartilham o mesmo login. Entrar ou sair numa aba vale para as outras
 *   (evento `storage`).
 * - O access token (JWT de 15 min) fica só em memória. Quem renova avisa as outras abas pelo
 *   BroadcastChannel, para elas não precisarem renovar também.
 * - Sem sessão, o app funciona como na fase 1, com tudo no localStorage.
 */
import { useSyncExternalStore } from 'react';

export interface Usuario {
  id: string;
  nome: string;
  email: string;
}

interface SessaoSalva {
  refreshToken: string;
  usuario: Usuario;
}

/** Resposta de /api/auth/login, /cadastro e /renovar. */
export interface RespostaAuth {
  token: string;
  expiraEm: string;
  refreshToken: string;
  usuario: Usuario;
}

export const CHAVE_SESSAO = 'cifrafole:sessao';

interface Acesso {
  token: string;
  expiraEm: number;
  usuarioId: string;
}

let acesso: Acesso | null = null;
const ouvintes = new Set<() => void>();
const aoExpirar = new Set<() => void>();

// Cache para o useSyncExternalStore devolver sempre o mesmo objeto enquanto nada mudou.
let lidoRaw: string | null | undefined;
let lido: SessaoSalva | null = null;

function ler(): SessaoSalva | null {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(CHAVE_SESSAO);
  } catch {
    return null;
  }
  if (raw === lidoRaw) return lido;
  lidoRaw = raw;
  lido = null;
  if (raw) {
    try {
      const s = JSON.parse(raw) as SessaoSalva;
      if (s && typeof s.refreshToken === 'string' && s.usuario && typeof s.usuario.id === 'string') lido = s;
    } catch {
      /* sessão corrompida: fica sem login */
    }
  }
  return lido;
}

function avisar() {
  for (const f of [...ouvintes]) f();
}

export function sessaoAtual(): SessaoSalva | null {
  return ler();
}

export function temSessao(): boolean {
  return ler() !== null;
}

export function usuarioAtual(): Usuario | null {
  return ler()?.usuario ?? null;
}

/** Access token guardado em memória, se ainda vale por mais 30 s e é da conta atual. */
export function acessoValido(): string | null {
  const s = ler();
  if (!acesso || !s || acesso.usuarioId !== s.usuario.id) return null;
  return acesso.expiraEm - Date.now() > 30_000 ? acesso.token : null;
}

export function esquecerAcesso() {
  acesso = null;
}

const canal: BroadcastChannel | null =
  typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('cifrafole:sessao') : null;

canal?.addEventListener('message', (e: MessageEvent) => {
  const a = e.data as Acesso | null;
  if (a && typeof a.token === 'string' && a.usuarioId === ler()?.usuario.id) acesso = a;
});

/** Guarda o login (depois de entrar, cadastrar ou renovar). */
export function guardarSessao(r: RespostaAuth) {
  const anterior = ler();
  const salva: SessaoSalva = { refreshToken: r.refreshToken, usuario: r.usuario };
  localStorage.setItem(CHAVE_SESSAO, JSON.stringify(salva));
  acesso = { token: r.token, expiraEm: Date.parse(r.expiraEm), usuarioId: r.usuario.id };
  canal?.postMessage(acesso);
  const mudouConta = anterior?.usuario.id !== r.usuario.id;
  const mudouNome = anterior?.usuario.nome !== r.usuario.nome || anterior?.usuario.email !== r.usuario.email;
  if (mudouConta || mudouNome) avisar();
}

/** Sai da conta neste aparelho (todas as abas). Os dados locais continuam. */
export function encerrarSessao() {
  acesso = null;
  const tinha = ler() !== null;
  localStorage.removeItem(CHAVE_SESSAO);
  if (tinha) avisar();
}

/** A sessão caiu (renovação recusada): sai e avisa quem leva para a tela de entrar. */
export function sessaoExpirou() {
  encerrarSessao();
  for (const f of [...aoExpirar]) f();
}

export function assinarSessao(f: () => void): () => void {
  ouvintes.add(f);
  return () => ouvintes.delete(f);
}

export function aoExpirarSessao(f: () => void): () => void {
  aoExpirar.add(f);
  return () => aoExpirar.delete(f);
}

// Login ou saída em outra aba.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== CHAVE_SESSAO && e.key !== null) return;
    const antes = lido?.usuario.id;
    const depois = ler()?.usuario.id;
    if (antes !== depois) acesso = null;
    avisar();
  });
}

/** Conta logada (ou null), atualizada quando alguém entra ou sai, nesta aba ou em outra. */
export function useUsuario(): Usuario | null {
  return useSyncExternalStore(assinarSessao, usuarioAtual, () => null);
}
