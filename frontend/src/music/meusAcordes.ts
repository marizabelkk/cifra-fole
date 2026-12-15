/**
 * "Meus acordes": todos os acordes das músicas salvas, cada um com as músicas
 * que o usam, já no tom em que cada música foi deixada (transposição salva).
 *
 * Acordes enarmônicos (A#7 e Bb7, C#m/G# e Dbm/Ab: mesmo tipo e mesmo baixo)
 * viram um acorde só, com os dois nomes. Os nomes continuam separados para as
 * correções e para o "Já sei", que são guardados por nome.
 */
import { chordKey, chroma, parseChord } from './chords';
import { parseSheet } from './parser';
import { keyUsesFlats, songOriginalKey, transposeChord, transposeKey } from './transpose';

/** O que a junção precisa de cada música (Song tem tudo isso). */
export interface MusicaComCifra {
  id: string;
  titulo: string;
  artista?: string;
  tom: string;
  texto: string;
  transposicao?: number;
}

export interface MusicaDoAcorde {
  id: string;
  titulo: string;
  artista?: string;
}

export interface AcordeDasMusicas {
  /** Identidade do grupo enarmônico (tônica e baixo por altura + sufixo). */
  id: string;
  /** Nomes do acorde nas músicas: o mais usado primeiro, depois em ordem alfabética. */
  nomes: string[];
  /** Músicas que usam o acorde (qualquer um dos nomes), cada uma uma vez. */
  musicas: MusicaDoAcorde[];
}

export type FiltroAcordes = 'aprender' | 'sei' | 'todos';

const collator = new Intl.Collator('pt-BR');

/** Acordes diferentes da música, no tom salvo, como chaves de nome ("F7M/C"). */
export function acordesDaMusica(song: MusicaComCifra): string[] {
  const sheet = parseSheet(song.texto);
  const semitones = song.transposicao ?? 0;
  const key = transposeKey(songOriginalKey(song.tom, sheet.writtenKey, sheet.chords), semitones);
  const flats = keyUsesFlats(key);
  const out = new Set<string>();
  for (const original of sheet.chords) out.add(chordKey(transposeChord(original, semitones, flats)));
  return [...out];
}

/** Mesmo grupo = mesma tônica e mesmo baixo (por altura) e mesmo sufixo escrito. */
export function grupoEnarmonico(nome: string): string {
  const chord = parseChord(nome);
  if (!chord) return nome;
  const bass = chord.bass ? String(chroma(chord.bass)) : '';
  return `${chroma(chord.root)}|${chordKey(chord.suffix)}|${bass}`;
}

/** Junta os acordes de todas as músicas, do mais usado para o menos usado. */
export function juntarAcordes(songs: MusicaComCifra[]): AcordeDasMusicas[] {
  const grupos = new Map<string, { porNome: Map<string, Set<string>>; musicas: Map<string, MusicaDoAcorde> }>();
  for (const song of songs) {
    for (const nome of acordesDaMusica(song)) {
      const id = grupoEnarmonico(nome);
      let g = grupos.get(id);
      if (!g) grupos.set(id, (g = { porNome: new Map(), musicas: new Map() }));
      if (!g.porNome.has(nome)) g.porNome.set(nome, new Set());
      g.porNome.get(nome)!.add(song.id);
      g.musicas.set(song.id, { id: song.id, titulo: song.titulo, artista: song.artista });
    }
  }
  const lista: AcordeDasMusicas[] = [...grupos].map(([id, g]) => ({
    id,
    nomes: [...g.porNome]
      .sort((a, b) => b[1].size - a[1].size || collator.compare(a[0], b[0]))
      .map(([nome]) => nome),
    musicas: [...g.musicas.values()],
  }));
  return ordenarAcordes(lista);
}

/** Mais músicas primeiro; empate em ordem alfabética do nome principal. */
export function ordenarAcordes(lista: AcordeDasMusicas[]): AcordeDasMusicas[] {
  return [...lista].sort((a, b) => b.musicas.length - a.musicas.length || collator.compare(a.nomes[0], b.nomes[0]));
}

/** "Já sei" marcado em qualquer um dos nomes vale para o acorde inteiro. */
export function estaSabido(acorde: AcordeDasMusicas, sabidos: ReadonlySet<string>): boolean {
  return acorde.nomes.some((n) => sabidos.has(n));
}

export function filtrarAcordes(
  lista: AcordeDasMusicas[],
  sabidos: ReadonlySet<string>,
  filtro: FiltroAcordes,
): AcordeDasMusicas[] {
  if (filtro === 'todos') return ordenarAcordes(lista);
  const querSabido = filtro === 'sei';
  return ordenarAcordes(lista.filter((a) => estaSabido(a, sabidos) === querSabido));
}

/** Os acordes ainda não marcados que aparecem em mais músicas. */
export function aprendaPrimeiro(
  lista: AcordeDasMusicas[],
  sabidos: ReadonlySet<string>,
  quantos = 3,
): AcordeDasMusicas[] {
  return filtrarAcordes(lista, sabidos, 'aprender').slice(0, quantos);
}
