/**
 * Acordes que a pessoa marcou como "Já sei" na aba Acordes.
 *
 * Guardados por nome de acorde (normalizado, ex.: "F7M/C"). A tela trata os
 * nomes enarmônicos (A#7 e Bb7) como um acorde só.
 *
 * Fase 1: localStorage. Fase 2: a mesma interface passa a chamar a API.
 * As telas só conhecem `AcordesRepository`.
 */
import { chordKey } from '../music/chords';

export interface AcordesRepository {
  /** Nomes dos acordes marcados como "Já sei". */
  listar(): Promise<string[]>;
  marcar(simbolo: string): Promise<void>;
  desmarcar(simbolo: string): Promise<void>;
}

const STORAGE_KEY = 'cifrafole:acordes-sabidos';

export class LocalStorageAcordesRepository implements AcordesRepository {
  constructor(private storage: Storage = window.localStorage) {}

  private read(): string[] {
    try {
      const data = JSON.parse(this.storage.getItem(STORAGE_KEY) ?? '[]');
      return Array.isArray(data) ? data.filter((s): s is string => typeof s === 'string') : [];
    } catch {
      return [];
    }
  }

  private write(simbolos: string[]) {
    this.storage.setItem(STORAGE_KEY, JSON.stringify(simbolos));
  }

  async listar(): Promise<string[]> {
    return this.read();
  }

  async marcar(simbolo: string): Promise<void> {
    const key = chordKey(simbolo);
    const atuais = this.read();
    if (!atuais.includes(key)) this.write([...atuais, key]);
  }

  async desmarcar(simbolo: string): Promise<void> {
    const key = chordKey(simbolo);
    this.write(this.read().filter((s) => s !== key));
  }
}

export const acordesRepository: AcordesRepository = new LocalStorageAcordesRepository();
