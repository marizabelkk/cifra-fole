/**
 * Transposição (RF07) e detecção do tom provável.
 *
 * A transposição troca só as notas (tônica e baixo) e mantém o resto do
 * acorde como foi escrito: F7M/C + 2 → G7M/D. A grafia (sustenido ou bemol)
 * segue a armadura do tom de destino, calculada com o Tonal.js.
 */
import { Key, Note } from 'tonal';
import { chroma, parseChord, type Chord } from './chords';

const SHARPS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLATS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

/** Grafia preferida do tom maior para cada classe de altura. */
const MAJOR_KEY_NAMES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
/** Grafia preferida do tom menor para cada classe de altura. */
const MINOR_KEY_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'G#', 'A', 'Bb', 'B'];

export interface SongKey {
  tonic: string;
  minor: boolean;
}

export function parseKey(text: string | null | undefined): SongKey | null {
  if (!text) return null;
  const m = /^([A-G](?:#|b)?)(m?)$/.exec(text.trim().replace('♯', '#').replace('♭', 'b'));
  if (!m) return null;
  return { tonic: m[1], minor: m[2] === 'm' };
}

export function formatKey(key: SongKey): string {
  return key.tonic + (key.minor ? 'm' : '');
}

/** O tom usa bemóis na armadura? (Tonal.js) */
export function keyUsesFlats(key: SongKey): boolean {
  const alteration = key.minor
    ? Key.minorKey(key.tonic).alteration
    : Key.majorKey(key.tonic).alteration;
  return alteration < 0;
}

export function mod12(n: number): number {
  return ((n % 12) + 12) % 12;
}

/** Transpõe o nome de um tom: C + 2 → D; Am + 1 → Bbm. */
export function transposeKey(key: SongKey, semitones: number): SongKey {
  const c = mod12(chroma(key.tonic) + semitones);
  return { tonic: (key.minor ? MINOR_KEY_NAMES : MAJOR_KEY_NAMES)[c], minor: key.minor };
}

export function transposeNote(note: string, semitones: number, useFlats: boolean): string {
  const c = mod12(chroma(note) + semitones);
  return (useFlats ? FLATS : SHARPS)[c];
}

/**
 * Transpõe um símbolo de acorde. Se não for acorde, devolve o texto como veio.
 * `useFlats` define a grafia; se omitido, mantém a "preferência" do próprio acorde.
 */
export function transposeChord(symbol: string, semitones: number, useFlats?: boolean): string {
  const chord = parseChord(symbol);
  if (!chord) return symbol;
  if (mod12(semitones) === 0) return chord.symbol;
  const flats = useFlats ?? chord.root.includes('b');
  const root = transposeNote(chord.root, semitones, flats);
  const bass = chord.bass ? transposeNote(chord.bass, semitones, flats) : null;
  return root + chord.suffix + (bass ? '/' + bass : '');
}

/** Peso de cada acorde para o tom provável: casa com as tríades do tom? */
function triadName(chord: Chord): string | null {
  switch (chord.triad) {
    case 'maior':
    case 'sus4':
    case 'sus2':
    case 'quinta':
      return chord.root;
    case 'menor':
      return chord.root + 'm';
    case 'diminuto':
      return chord.root + 'dim';
    default:
      return null;
  }
}

function sameTriad(a: string, b: string): boolean {
  const ma = /^([A-G][#b]?)(.*)$/.exec(a);
  const mb = /^([A-G][#b]?)(.*)$/.exec(b);
  if (!ma || !mb) return false;
  return Note.chroma(ma[1]) === Note.chroma(mb[1]) && ma[2] === mb[2];
}

/**
 * Tom provável a partir da sequência de acordes da música.
 * Conta quantos acordes cabem no campo harmônico de cada um dos 24 tons,
 * com bônus para o primeiro e o último acorde quando são a tônica.
 */
export function detectKey(symbols: string[]): SongKey | null {
  const chords = symbols.map(parseChord).filter((c): c is Chord => c !== null);
  if (chords.length === 0) return null;
  const triads = chords.map(triadName);
  const first = triads[0];
  const last = triads[triads.length - 1];

  let best: { key: SongKey; score: number } | null = null;
  for (let c = 0; c < 12; c++) {
    for (const minor of [false, true]) {
      const key: SongKey = { tonic: (minor ? MINOR_KEY_NAMES : MAJOR_KEY_NAMES)[c], minor };
      const diatonic: string[] = minor
        ? [...Key.minorKey(key.tonic).natural.triads, ...Key.minorKey(key.tonic).harmonic.triads]
        : [...Key.majorKey(key.tonic).triads];
      const tonicTriad = key.tonic + (minor ? 'm' : '');
      let score = 0;
      for (const t of triads) {
        if (t && diatonic.some((d) => sameTriad(d, t))) score += 1;
        if (t && sameTriad(t, tonicTriad)) score += 0.5;
      }
      if (first && sameTriad(first, tonicTriad)) score += 2;
      if (last && sameTriad(last, tonicTriad)) score += 2;
      if (!best || score > best.score) best = { key, score };
    }
  }
  return best?.key ?? null;
}

/**
 * Tom original de uma música: o tom salvo, senão o "Tom:" escrito na cifra,
 * senão o tom provável pelos acordes (Dó maior se nada servir).
 */
export function songOriginalKey(tom: string | null | undefined, writtenKey: string | null, chords: string[]): SongKey {
  return parseKey(tom) ?? parseKey(writtenKey) ?? detectKey(chords) ?? { tonic: 'C', minor: false };
}
