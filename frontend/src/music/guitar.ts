/**
 * Formas de acorde no violão (afinação padrão: Mi Lá Ré Sol Si Mi).
 *
 * 1. Procura numa tabela de formas conhecidas (acordes abertos e inversões comuns).
 * 2. Se não achar, monta uma pestana móvel (formato de Mi ou de Lá).
 * 3. Para baixo invertido fora da tabela, tenta colocar o baixo na 6ª ou 5ª corda.
 * 4. Sem forma possível, devolve null: o painel mostra só as notas.
 *
 * `frets` vai da 6ª corda (Mi grave) para a 1ª (Mi agudo); null = não tocar, 0 = solta.
 */
import { Note } from 'tonal';
import { chordNotes, chroma, parseChord, type Chord } from './chords';

export type Frets = (number | null)[];

export interface GuitarShape {
  frets: Frets;
  /** Primeira casa mostrada no diagrama (1 = desenha a pestana do braço). */
  baseFret: number;
  barre: { fret: number; from: number; to: number } | null;
}

export const STRINGS = ['E', 'A', 'D', 'G', 'B', 'E'];
const STRING_CHROMA = STRINGS.map((s) => chroma(s));

/** Nome curto da "família" do acorde, usado na tabela e nas formas móveis. */
export function shapeQuality(chord: Chord): string | null {
  const { triad, seventh, sixth } = chord;
  const ext = chord.extensions.join(',');
  if (triad === 'maior' && !seventh && !sixth && ext === '') return '';
  if (triad === 'menor' && !seventh && !sixth && ext === '') return 'm';
  if (triad === 'maior' && seventh === '7m' && !sixth && ext === '') return '7';
  if (triad === 'menor' && seventh === '7m' && !sixth && ext === '') return 'm7';
  if (triad === 'maior' && seventh === '7M' && !sixth && ext === '') return '7M';
  if (triad === 'maior' && !seventh && sixth && ext === '') return '6';
  if (triad === 'menor' && !seventh && sixth && ext === '') return 'm6';
  if (triad === 'sus4' && !seventh && ext === '') return '4';
  if (triad === 'sus4' && seventh === '7m' && ext === '') return '7(4)';
  if (triad === 'sus2' && !seventh && ext === '') return 'sus2';
  if (triad === 'maior' && !seventh && !sixth && ext === '9M') return '9';
  if (triad === 'menor' && !seventh && !sixth && ext === '9M') return 'm9';
  if (triad === 'maior' && seventh === '7m' && ext === '9M') return '7(9)';
  if (triad === 'diminuto' && seventh === '7d' && ext === '') return '°';
  if (triad === 'diminuto' && seventh === '7m' && ext === '') return 'm7(b5)';
  if (triad === 'aumentado' && !seventh && ext === '') return '+';
  if (triad === 'quinta') return '5';
  return null;
}

function parseFrets(s: string): Frets {
  const parts = s.includes(',') ? s.split(',') : s.split('');
  return parts.map((p) => (p === 'x' || p === 'X' ? null : Number(p)));
}

/** Formas conhecidas. Chave: como se escreve na cifra. */
const KNOWN_SHAPES: [string, string][] = [
  // Dó
  ['C', 'x32010'], ['C7', 'x32310'], ['C7M', 'x32000'], ['C6', 'x32210'],
  ['C9', 'x32030'], ['C4', 'x33011'], ['C/E', '032010'], ['C/G', '332010'],
  ['C/B', 'x22010'], ['C7/Bb', 'x12310'],
  // Ré
  ['D', 'xx0232'], ['Dm', 'xx0231'], ['D7', 'xx0212'], ['Dm7', 'xx0211'],
  ['D7M', 'xx0222'], ['D4', 'xx0233'], ['D6', 'xx0202'], ['Dsus2', 'xx0230'],
  ['D/F#', '200232'], ['D/A', 'x00232'], ['Dm/F', '1x0231'],
  // Mi
  ['E', '022100'], ['Em', '022000'], ['E7', '020100'], ['Em7', '022030'],
  ['E7M', '021100'], ['E4', '022200'], ['E9', '024100'], ['Em9', '024000'],
  ['E/G#', '4x2100'], ['Em/D', 'xx0000'],
  // Fá
  ['F7M', 'xx3210'], ['F7M/C', 'x33210'], ['F/C', 'x33211'], ['F/A', 'x03211'],
  ['F9', 'xx3213'],
  // Sol
  ['G', '320003'], ['G7', '320001'], ['G7M', '320002'], ['G6', '320000'],
  ['G4', '3x0013'], ['G9', '3x0203'], ['G/B', 'x20003'], ['G/D', 'xx0003'],
  ['G/F', '1x0003'], ['G7/B', 'x20001'],
  // Lá
  ['A', 'x02220'], ['Am', 'x02210'], ['A7', 'x02020'], ['Am7', 'x02010'],
  ['A7M', 'x02120'], ['A4', 'x02230'], ['A9', 'x02420'], ['Am9', 'x02410'],
  ['A6', 'x02222'], ['Am6', 'x02212'], ['Asus2', 'x02200'], ['A7(4)', 'x02030'],
  ['Am/G', '3x2210'], ['Am7/G', '302010'], ['A/C#', 'x42220'], ['Am/C', 'x32210'],
  // Si
  ['B7', 'x21202'],
];

const tableKey = (root: string, quality: string, bass: string | null) =>
  `${chroma(root)}|${quality}|${bass ? chroma(bass) : ''}`;

const TABLE = new Map<string, Frets>();
for (const [symbol, frets] of KNOWN_SHAPES) {
  const chord = parseChord(symbol);
  if (!chord) throw new Error(`Forma inválida na tabela: ${symbol}`);
  const q = shapeQuality(chord);
  if (q === null) throw new Error(`Qualidade sem forma: ${symbol}`);
  TABLE.set(tableKey(chord.root, q, chord.bass), parseFrets(frets));
}

/** Formas móveis: deslocamento de casas a partir da tônica (na 6ª ou na 5ª corda). */
const E_SHAPES: Record<string, Frets> = {
  '': [0, 2, 2, 1, 0, 0],
  m: [0, 2, 2, 0, 0, 0],
  '7': [0, 2, 0, 1, 0, 0],
  m7: [0, 2, 0, 0, 0, 0],
  '7M': [0, null, 1, 1, 0, null],
  '6': [0, null, -1, 1, 0, null],
  m6: [0, null, -1, 0, 0, null],
  '4': [0, 2, 2, 2, 0, 0],
  '7(4)': [0, 2, 0, 2, 0, 0],
  '9': [0, 2, 4, 1, 0, 0],
  '°': [0, null, -1, 0, -1, null],
  'm7(b5)': [0, null, 0, 0, -1, null],
  '5': [0, 2, 2, null, null, null],
};

const A_SHAPES: Record<string, Frets> = {
  '': [null, 0, 2, 2, 2, 0],
  m: [null, 0, 2, 2, 1, 0],
  '7': [null, 0, 2, 0, 2, 0],
  m7: [null, 0, 2, 0, 1, 0],
  '7M': [null, 0, 2, 1, 2, 0],
  '6': [null, 0, 2, 2, 2, 2],
  m6: [null, 0, 2, 2, 1, 2],
  '4': [null, 0, 2, 2, 3, 0],
  '7(4)': [null, 0, 2, 0, 3, 0],
  sus2: [null, 0, 2, 2, 0, 0],
  '9': [null, 0, 2, 4, 2, 0],
  m9: [null, 0, 2, 4, 1, 0],
  '7(9)': [null, 0, -1, 0, 0, null],
  '°': [null, 0, 1, -1, 1, null],
  'm7(b5)': [null, 0, 1, 0, 1, null],
  '+': [null, 0, -1, -2, -2, null],
  '5': [null, 0, 2, 2, null, null],
};

function movable(offsets: Frets, rootString: number, root: string): Frets {
  let r = (chroma(root) - STRING_CHROMA[rootString] + 12) % 12;
  const minOffset = Math.min(...offsets.filter((o): o is number => o !== null));
  if (r + minOffset < 0) r += 12;
  // r = 0 é válido: as formas acima são exatamente os acordes abertos de Mi e Lá.
  return offsets.map((o) => (o === null ? null : r + o));
}

function maxFret(frets: Frets): number {
  return Math.max(0, ...frets.filter((f): f is number => f !== null));
}

/** Notas que soam, da corda mais grave para a mais aguda. */
export function soundingNotes(frets: Frets): number[] {
  const out: number[] = [];
  frets.forEach((f, i) => {
    if (f !== null) out.push((STRING_CHROMA[i] + f) % 12);
  });
  return out;
}

/** A forma toca o acorde? Só notas do acorde, com tônica, terça (se houver) e o baixo certo. */
export function shapeMatches(frets: Frets, chord: Chord): boolean {
  const sounding = soundingNotes(frets);
  if (sounding.length < 3) return chord.triad === 'quinta' && sounding.length >= 2;
  const allowed = new Set(chordNotes(chord).map(chroma));
  if (!sounding.every((c) => allowed.has(c))) return false;
  if (!sounding.includes(chroma(chord.root))) return false;
  const third = chord.intervals.find((iv) => /^[234]/.test(iv));
  if (third && !sounding.includes(chroma(Note.transpose(chord.root, third)))) return false;
  const bass = chroma(chord.bass ?? chord.root);
  return sounding[0] === bass;
}

/** Tenta pôr o baixo invertido na 6ª ou na 5ª corda, mantendo o resto da forma. */
function withBass(base: Frets, bass: string): Frets[] {
  const lowest = base.findIndex((f) => f !== null);
  const fretted = base.filter((f): f is number => f !== null && f > 0);
  const lo = fretted.length ? Math.min(...fretted) : 1;
  const hi = fretted.length ? Math.max(...fretted) : 3;
  const target = chroma(bass);
  const out: Frets[] = [];
  for (let s = 0; s <= Math.min(1, lowest); s++) {
    const options = [0];
    for (let f = Math.max(1, lo - 1); f <= hi + 1; f++) options.push(f);
    for (const f of options) {
      if ((STRING_CHROMA[s] + f) % 12 !== target) continue;
      out.push(base.map((v, i) => (i < s ? null : i === s ? f : v)));
    }
  }
  return out;
}

function finish(frets: Frets): GuitarShape {
  const fretted = frets.filter((f): f is number => f !== null && f > 0);
  const max = maxFret(frets);
  const min = fretted.length ? Math.min(...fretted) : 1;
  const baseFret = max <= 4 ? 1 : min;

  let barre: GuitarShape['barre'] = null;
  if (fretted.length) {
    const idx = frets.map((f, i) => (f === min ? i : -1)).filter((i) => i >= 0);
    const lowestSounding = frets.findIndex((f) => f !== null);
    if (idx.length >= 2) {
      const from = idx[0];
      const to = idx[idx.length - 1];
      const ok = frets.slice(from, to + 1).every((f) => f !== null && f >= min);
      // Pestana de verdade: 3+ cordas na mesma casa, ou da corda mais grave até a 1ª (Bm, F).
      const real = idx.length >= 3 || (from === lowestSounding && to === 5);
      if (ok && real) barre = { fret: min, from, to };
    }
  }
  return { frets, baseFret, barre };
}

export function guitarShape(chord: Chord): GuitarShape | null {
  const quality = shapeQuality(chord);
  if (quality === null) return null;

  const known = TABLE.get(tableKey(chord.root, quality, chord.bass));
  if (known) return finish(known);

  const candidates: Frets[] = [];
  const tableRoot = TABLE.get(tableKey(chord.root, quality, null));
  if (tableRoot) candidates.push(tableRoot);
  if (E_SHAPES[quality]) candidates.push(movable(E_SHAPES[quality], 0, chord.root));
  if (A_SHAPES[quality]) candidates.push(movable(A_SHAPES[quality], 1, chord.root));

  const rootPosition = { ...chord, bass: null };
  const valid = candidates
    .filter((f) => shapeMatches(f, rootPosition))
    .sort((a, b) => maxFret(a) - maxFret(b));

  if (!chord.bass) return valid.length ? finish(valid[0]) : null;

  for (const base of valid) {
    for (const inverted of withBass(base, chord.bass)) {
      if (shapeMatches(inverted, chord)) return finish(inverted);
    }
  }
  return null;
}

/** "x 3 3 2 1 0" */
export function fretsToText(frets: Frets): string {
  return frets.map((f) => (f === null ? 'x' : String(f))).join(' ');
}
