/**
 * Espera o servidor acordar.
 *
 * No plano gratuito a API dorme depois de 15 min sem uso e leva de 1 a 2 minutos para voltar.
 * Antes de uma chamada, se faz tempo que a API não responde, perguntamos primeiro se ela está
 * de pé (`/actuator/health/liveness`) e só então mandamos a chamada de verdade, uma única vez.
 * Assim nada é repetido às cegas: mandar duas vezes a mesma renovação derrubaria o login.
 *
 * Servidor dormindo e falta de internet chegam ao `fetch` com o mesmo erro. Para separar,
 * fazemos um pedido `no-cors`: se ele passa, a hospedagem está no ar e só falta a API subir.
 */
import { useSyncExternalStore } from 'react';

export type MotivoFalha = 'sem_conexao' | 'servidor_dormindo';

export class ServidorForaDoAr extends Error {
  constructor(public motivo: MotivoFalha) {
    super(motivo);
    this.name = 'ServidorForaDoAr';
  }
}

/** Menos que os 15 min que o servidor leva para dormir. */
const ACORDADO_POR = 10 * 60_000;
/** Só avisa se demorar: com o servidor acordado, nada aparece. */
const AVISAR_DEPOIS = 2_000;
const ENTRE_TENTATIVAS = 3_000;
const TEMPO_POR_PEDIDO = 30_000;
const DESISTIR_DEPOIS = 4 * 60_000;

let vistoEm = -Infinity;
let esperando: Promise<void> | null = null;
let acordando = false;
const ouvintes = new Set<() => void>();

function mudarAviso(valor: boolean) {
  if (acordando === valor) return;
  acordando = valor;
  for (const f of [...ouvintes]) f();
}

/** A API respondeu agora. */
export function servidorRespondeu() {
  vistoEm = Date.now();
}

/** Uma chamada falhou: a próxima volta a perguntar se a API está de pé. */
export function esquecerServidor() {
  vistoEm = -Infinity;
}

const pausa = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms));

type Pedido = { tipo: 'resposta'; res: Response } | { tipo: 'demorou' } | { tipo: 'falhou' };

async function pedir(url: string, init: RequestInit = {}): Promise<Pedido> {
  const controle = new AbortController();
  const relogio = setTimeout(() => controle.abort(), TEMPO_POR_PEDIDO);
  try {
    return { tipo: 'resposta', res: await fetch(url, { ...init, cache: 'no-store', signal: controle.signal }) };
  } catch {
    return { tipo: controle.signal.aborted ? 'demorou' : 'falhou' };
  } finally {
    clearTimeout(relogio);
  }
}

async function esperar(url: string): Promise<void> {
  const inicio = Date.now();
  let semRede = 0;
  for (;;) {
    const r = await pedir(url);
    // Qualquer resposta que não seja 5xx veio da API; 5xx é a hospedagem com a API fora.
    if (r.tipo === 'resposta' && r.res.status < 500) return servidorRespondeu();
    if (r.tipo === 'falhou') {
      if (navigator.onLine === false) throw new ServidorForaDoAr('sem_conexao');
      const alcanca = (await pedir(url, { mode: 'no-cors' })).tipo !== 'falhou';
      semRede = alcanca ? 0 : semRede + 1;
      // Duas seguidas, porque uma conexão pode cair sozinha enquanto a API sobe.
      if (semRede >= 2) throw new ServidorForaDoAr('sem_conexao');
    }
    if (Date.now() - inicio >= DESISTIR_DEPOIS) throw new ServidorForaDoAr('servidor_dormindo');
    await pausa(ENTRE_TENTATIVAS);
  }
}

/** Resolve quando a API está de pé. Chamadas ao mesmo tempo esperam juntas. */
export function esperarServidor(baseUrl: string): Promise<void> {
  if (Date.now() - vistoEm < ACORDADO_POR) return Promise.resolve();
  if (!esperando) {
    const relogio = setTimeout(() => mudarAviso(true), AVISAR_DEPOIS);
    esperando = esperar(`${baseUrl}/actuator/health/liveness`).finally(() => {
      clearTimeout(relogio);
      mudarAviso(false);
      esperando = null;
    });
  }
  return esperando;
}

/** Verdadeiro enquanto alguma chamada espera o servidor acordar. */
export function useServidorAcordando(): boolean {
  return useSyncExternalStore(
    (f) => {
      ouvintes.add(f);
      return () => ouvintes.delete(f);
    },
    () => acordando,
    () => false,
  );
}
