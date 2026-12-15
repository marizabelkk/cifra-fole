/**
 * Leva o que está no aparelho (músicas, correções, acordes sabidos e preferências) para a
 * conta, por POST /api/importar, em lotes de até 50 músicas. O primeiro lote leva também as
 * correções, os acordes e as preferências.
 *
 * Repetir não duplica (o servidor pula as músicas que já vieram, pelo id do aparelho), então
 * se cair no meio basta chamar de novo. Os dados do aparelho não são apagados.
 */
import { api, json } from './api';
import { LocalStorageAcordesRepository } from './acordesRepository';
import { configuracaoLocal } from './configuracoesRepository';
import { LocalStorageCorrecoesRepository } from './correcoesRepository';
import { LocalStorageSongRepository, type Song } from './songRepository';

export const MUSICAS_POR_LOTE = 50;

/** Limites do servidor para uma música (a que não cabe é deixada de fora, não derruba o lote). */
const TEXTO_MAX_BYTES = 50 * 1024;
const TITULO_MAX = 200;

export interface Progresso {
  /** Músicas já enviadas. */
  enviadas: number;
  total: number;
}

export interface ResultadoImportacao {
  importadas: number;
  /** Já estavam na conta (importação repetida). */
  jaEstavam: number;
  /** Grandes demais para o servidor; continuam só no aparelho. */
  naoCouberam: Song[];
}

interface Contagem {
  importados: number;
  pulados: number;
}
interface RespostaImportar {
  musicas: Contagem;
}

function cabe(s: Song): boolean {
  const titulo = (s.titulo ?? '').trim();
  return (
    titulo.length > 0 &&
    titulo.length <= TITULO_MAX &&
    (s.artista ?? '').length <= TITULO_MAX &&
    new TextEncoder().encode(s.texto ?? '').length <= TEXTO_MAX_BYTES
  );
}

export async function importarDoAparelho(
  aoProgredir: (p: Progresso) => void = () => {},
  storage: Storage = window.localStorage,
): Promise<ResultadoImportacao> {
  const todas = await new LocalStorageSongRepository(storage).listar();
  const musicas = todas.filter(cabe);
  const naoCouberam = todas.filter((s) => !cabe(s));
  const correcoes = await new LocalStorageCorrecoesRepository(storage).listar();
  const acordesSabidos = await new LocalStorageAcordesRepository(storage).listar();
  const configuracao = configuracaoLocal(storage);

  const total = musicas.length;
  let enviadas = 0;
  let importadas = 0;
  let jaEstavam = 0;
  aoProgredir({ enviadas, total });

  const lotes = Math.max(1, Math.ceil(total / MUSICAS_POR_LOTE));
  for (let i = 0; i < lotes; i++) {
    const lote = musicas.slice(i * MUSICAS_POR_LOTE, (i + 1) * MUSICAS_POR_LOTE);
    const corpo = i === 0 ? { musicas: lote, correcoes, acordesSabidos, configuracao } : { musicas: lote };
    const r = await api<RespostaImportar>('/api/importar', json('POST', corpo));
    importadas += r.musicas.importados;
    jaEstavam += r.musicas.pulados;
    enviadas += lote.length;
    aoProgredir({ enviadas, total });
  }
  return { importadas, jaEstavam, naoCouberam };
}
