/**
 * Correções de acordes da sanfona ("Este acorde está errado?").
 *
 * Guardadas por nome de acorde (ex.: "Am7", "F7M/C"), valem em todas as músicas
 * no lugar da regra automática de accordion.ts.
 *
 * Fase 1: localStorage. Fase 2: a mesma interface pode chamar a API. As telas
 * só conhecem `CorrecoesRepository`.
 */
import type { AccordionCorrection } from '../music/accordion';
import { chordKey } from '../music/chords';

export interface Correcao extends AccordionCorrection {
  /** Nome do acorde, normalizado (♯/♭ viram #/b). */
  simbolo: string;
  atualizadaEm: string;
}

export interface CorrecoesRepository {
  listar(): Promise<Correcao[]>;
  buscar(simbolo: string): Promise<Correcao | null>;
  salvar(simbolo: string, correcao: AccordionCorrection): Promise<Correcao>;
  apagar(simbolo: string): Promise<void>;
}

const STORAGE_KEY = 'cifrafole:correcoes';

/** Chave da correção: o nome do acorde sem espaços e com #/b. */
export const chaveAcorde = chordKey;

export class LocalStorageCorrecoesRepository implements CorrecoesRepository {
  constructor(private storage: Storage = window.localStorage) {}

  private read(): Record<string, Correcao> {
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      const data = raw ? JSON.parse(raw) : {};
      return data && typeof data === 'object' ? data : {};
    } catch {
      return {};
    }
  }

  private write(data: Record<string, Correcao>) {
    this.storage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  async listar(): Promise<Correcao[]> {
    return Object.values(this.read());
  }

  async buscar(simbolo: string): Promise<Correcao | null> {
    return this.read()[chaveAcorde(simbolo)] ?? null;
  }

  async salvar(simbolo: string, correcao: AccordionCorrection): Promise<Correcao> {
    const data = this.read();
    const key = chaveAcorde(simbolo);
    const salva: Correcao = {
      simbolo: key,
      baixos: correcao.baixos.map((b) => ({ row: b.row, note: b.note })),
      teclas: [...new Set(correcao.teclas)].sort((a, b) => a - b),
      atualizadaEm: new Date().toISOString(),
    };
    data[key] = salva;
    this.write(data);
    return salva;
  }

  async apagar(simbolo: string): Promise<void> {
    const data = this.read();
    delete data[chaveAcorde(simbolo)];
    this.write(data);
  }
}

export const correcoesRepository: CorrecoesRepository = new LocalStorageCorrecoesRepository();
