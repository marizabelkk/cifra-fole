/**
 * Músicas salvas.
 *
 * Sem login: localStorage (fase 1). Com login: a mesma interface chama a API do
 * Spring Boot (GET/POST/PUT/DELETE /api/musicas). As telas só conhecem
 * `SongRepository`, então a troca não muda nada nelas.
 */
import { ApiError, api, json } from './api';
import { conformeSessao } from './conformeSessao';
import { EXAMPLE_SONG } from './exampleSong';

export interface Song {
  id: string;
  titulo: string;
  artista: string;
  estilo: string;
  /** Tom original da cifra, como foi salva (ex.: "C", "Am"). */
  tom: string;
  /** Texto da cifra, depois da limpeza. A estrutura é recalculada ao abrir. */
  texto: string;
  favorita: boolean;
  /** Semitons de transposição escolhidos por último (0 = tom original). */
  transposicao: number;
  criadoEm: string;
  atualizadoEm: string;
  abertaEm: string | null;
  /** ID do vídeo do YouTube (11 caracteres), ou null/ausente se não houver. */
  youtubeId?: string | null;
}

export type SongInput = Pick<Song, 'titulo' | 'artista' | 'estilo' | 'tom' | 'texto'> &
  Partial<Pick<Song, 'youtubeId'>> &
  Partial<Pick<Song, 'favorita' | 'transposicao' | 'abertaEm'>>;

export interface SongRepository {
  listar(): Promise<Song[]>;
  buscar(id: string): Promise<Song | null>;
  criar(input: SongInput): Promise<Song>;
  atualizar(id: string, changes: Partial<SongInput>): Promise<Song>;
  apagar(id: string): Promise<void>;
}

export const ESTILOS = ['Forró', 'Louvor', 'MPB', 'Sertanejo', 'Xote', 'Baião', 'Outro'];

const STORAGE_KEY = 'cifrafole:musicas';

function newId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

export class LocalStorageSongRepository implements SongRepository {
  constructor(private storage: Storage = window.localStorage) {}

  private read(): Song[] {
    const raw = this.storage.getItem(STORAGE_KEY);
    if (raw === null) {
      const now = new Date().toISOString();
      const seed: Song = {
        id: newId(),
        ...EXAMPLE_SONG,
        favorita: false,
        transposicao: 0,
        criadoEm: now,
        atualizadoEm: now,
        abertaEm: null,
      };
      this.write([seed]);
      return [seed];
    }
    try {
      const data = JSON.parse(raw);
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }

  private write(songs: Song[]) {
    this.storage.setItem(STORAGE_KEY, JSON.stringify(songs));
  }

  async listar(): Promise<Song[]> {
    return this.read().sort((a, b) => {
      const da = a.abertaEm ?? a.atualizadoEm;
      const db = b.abertaEm ?? b.atualizadoEm;
      return db.localeCompare(da);
    });
  }

  async buscar(id: string): Promise<Song | null> {
    return this.read().find((s) => s.id === id) ?? null;
  }

  async criar(input: SongInput): Promise<Song> {
    const now = new Date().toISOString();
    const song: Song = {
      id: newId(),
      favorita: false,
      transposicao: 0,
      abertaEm: null,
      ...input,
      criadoEm: now,
      atualizadoEm: now,
    };
    this.write([...this.read(), song]);
    return song;
  }

  async atualizar(id: string, changes: Partial<SongInput>): Promise<Song> {
    const songs = this.read();
    const i = songs.findIndex((s) => s.id === id);
    if (i < 0) throw new Error('Música não encontrada');
    const contentChanged = ['titulo', 'artista', 'estilo', 'tom', 'texto', 'youtubeId'].some((k) => k in changes);
    const song = {
      ...songs[i],
      ...changes,
      atualizadoEm: contentChanged ? new Date().toISOString() : songs[i].atualizadoEm,
    };
    songs[i] = song;
    this.write(songs);
    return song;
  }

  async apagar(id: string): Promise<void> {
    this.write(this.read().filter((s) => s.id !== id));
  }
}

/** Fase 2: as músicas da conta, em /api/musicas. */
export class ApiSongRepository implements SongRepository {
  listar(): Promise<Song[]> {
    return api<Song[]>('/api/musicas');
  }

  async buscar(id: string): Promise<Song | null> {
    try {
      return await api<Song>(`/api/musicas/${encodeURIComponent(id)}`);
    } catch (e) {
      // 404: não existe (ou é de outra conta); 400: id que não é da API (ex.: do aparelho).
      if (e instanceof ApiError && (e.status === 404 || e.status === 400)) return null;
      throw e;
    }
  }

  criar(input: SongInput): Promise<Song> {
    return api<Song>('/api/musicas', json('POST', input));
  }

  atualizar(id: string, changes: Partial<SongInput>): Promise<Song> {
    return api<Song>(`/api/musicas/${encodeURIComponent(id)}`, json('PUT', changes));
  }

  async apagar(id: string): Promise<void> {
    await api<void>(`/api/musicas/${encodeURIComponent(id)}`, { method: 'DELETE' });
  }
}

/** Com login, as músicas da conta; sem login, as do aparelho. */
export const songRepository: SongRepository = conformeSessao<SongRepository>(
  new LocalStorageSongRepository(),
  new ApiSongRepository(),
);
