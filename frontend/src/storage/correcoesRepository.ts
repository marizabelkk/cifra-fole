/**
 * Correções de acordes ("Este acorde está errado?"), separadas por instrumento:
 * corrigir o Am7 no violão não muda o Am7 da sanfona, e vice-versa.
 *
 * Guardadas por nome de acorde (ex.: "Am7", "F7M/C"), valem em todas as músicas no
 * lugar da forma automática (guitar.ts no violão, accordion.ts na sanfona).
 *
 * localStorage, chave `cifrafole:correcoes`: um objeto `{ "<instrumento>:<nome>": Correcao }`.
 * Antes da correção do violão, a chave era só o nome e não havia `instrumento`; essas
 * correções antigas são da sanfona e são migradas na primeira leitura, sem perder nada.
 *
 * Fase 1: localStorage. Fase 2: a mesma interface pode chamar a API. As telas
 * só conhecem `CorrecoesRepository`.
 */
import type { AccordionCorrection } from '../music/accordion';
import { chordKey } from '../music/chords';
import { normalizeGuitarCorrection, type GuitarCorrection } from '../music/guitar';

export type InstrumentoCorrecao = 'violao' | 'sanfona';

interface Base {
  /** Nome do acorde, normalizado (♯/♭ viram #/b, sem espaços). */
  simbolo: string;
  atualizadaEm: string;
}
export interface CorrecaoSanfona extends Base, AccordionCorrection {
  instrumento: 'sanfona';
}
export interface CorrecaoViolao extends Base, GuitarCorrection {
  instrumento: 'violao';
}
export type Correcao = CorrecaoSanfona | CorrecaoViolao;

export interface CorrecoesRepository {
  listar(): Promise<Correcao[]>;
  buscar(instrumento: 'sanfona', simbolo: string): Promise<CorrecaoSanfona | null>;
  buscar(instrumento: 'violao', simbolo: string): Promise<CorrecaoViolao | null>;
  salvar(instrumento: 'sanfona', simbolo: string, correcao: AccordionCorrection): Promise<CorrecaoSanfona>;
  salvar(instrumento: 'violao', simbolo: string, correcao: GuitarCorrection): Promise<CorrecaoViolao>;
  apagar(instrumento: InstrumentoCorrecao, simbolo: string): Promise<void>;
}

const STORAGE_KEY = 'cifrafole:correcoes';

/** Chave da correção: o nome do acorde sem espaços e com #/b. */
export const chaveAcorde = chordKey;

/** Chave no objeto do localStorage: "violao:Am7", "sanfona:F7M/C". */
export function chaveCorrecao(instrumento: InstrumentoCorrecao, simbolo: string): string {
  return `${instrumento}:${chaveAcorde(simbolo)}`;
}

/**
 * Lê o objeto salvo, migrando o formato antigo (chave = nome, sem `instrumento`,
 * sempre da sanfona). Devolve também se algo mudou, para gravar a migração.
 */
export function migrarCorrecoes(data: unknown): { correcoes: Record<string, Correcao>; migrou: boolean } {
  const correcoes: Record<string, Correcao> = {};
  let migrou = false;
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { correcoes, migrou };
  for (const [chave, valor] of Object.entries(data as Record<string, unknown>)) {
    if (!valor || typeof valor !== 'object') {
      migrou = true;
      continue;
    }
    const v = valor as Partial<Correcao> & Record<string, unknown>;
    const instrumento: InstrumentoCorrecao = v.instrumento === 'violao' ? 'violao' : 'sanfona';
    const simbolo = chaveAcorde(typeof v.simbolo === 'string' && v.simbolo ? v.simbolo : chave.replace(/^(violao|sanfona):/, ''));
    const nova = chaveCorrecao(instrumento, simbolo);
    if (nova !== chave || v.instrumento !== instrumento || v.simbolo !== simbolo) migrou = true;
    correcoes[nova] = { ...(v as object), instrumento, simbolo } as Correcao;
  }
  return { correcoes, migrou };
}

export class LocalStorageCorrecoesRepository implements CorrecoesRepository {
  constructor(private storage: Storage = window.localStorage) {}

  private read(): Record<string, Correcao> {
    let data: unknown;
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      data = raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
    const { correcoes, migrou } = migrarCorrecoes(data);
    if (migrou) this.write(correcoes);
    return correcoes;
  }

  private write(data: Record<string, Correcao>) {
    this.storage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  async listar(): Promise<Correcao[]> {
    return Object.values(this.read());
  }

  buscar(instrumento: 'sanfona', simbolo: string): Promise<CorrecaoSanfona | null>;
  buscar(instrumento: 'violao', simbolo: string): Promise<CorrecaoViolao | null>;
  async buscar(instrumento: InstrumentoCorrecao, simbolo: string): Promise<Correcao | null> {
    return this.read()[chaveCorrecao(instrumento, simbolo)] ?? null;
  }

  salvar(instrumento: 'sanfona', simbolo: string, correcao: AccordionCorrection): Promise<CorrecaoSanfona>;
  salvar(instrumento: 'violao', simbolo: string, correcao: GuitarCorrection): Promise<CorrecaoViolao>;
  async salvar(
    instrumento: InstrumentoCorrecao,
    simbolo: string,
    correcao: AccordionCorrection | GuitarCorrection,
  ): Promise<Correcao> {
    const data = this.read();
    const base = { simbolo: chaveAcorde(simbolo), atualizadaEm: new Date().toISOString() };
    let salva: Correcao;
    if (instrumento === 'violao') {
      salva = { instrumento, ...base, ...normalizeGuitarCorrection(correcao as GuitarCorrection) };
    } else {
      const c = correcao as AccordionCorrection;
      salva = {
        instrumento,
        ...base,
        baixos: c.baixos.map((b) => ({ row: b.row, note: b.note })),
        teclas: [...new Set(c.teclas)].sort((a, b) => a - b),
      };
    }
    data[chaveCorrecao(instrumento, simbolo)] = salva;
    this.write(data);
    return salva;
  }

  async apagar(instrumento: InstrumentoCorrecao, simbolo: string): Promise<void> {
    const data = this.read();
    delete data[chaveCorrecao(instrumento, simbolo)];
    this.write(data);
  }
}

export const correcoesRepository: CorrecoesRepository = new LocalStorageCorrecoesRepository();
