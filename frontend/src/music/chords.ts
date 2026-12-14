/**
 * Leitura de acordes na notação brasileira de cifra (C, Am7, G6, F7M, C4, C9,
 * G/B, F7M/C, Cdim, C°, Bm7(b5), D7(9), E7/9...).
 *
 * Convenções brasileiras adotadas (diferem da notação americana):
 * - "4" e "sus4" trocam a terça pela quarta: C4 = Dó, Fá, Sol.
 * - "9" e "2" acrescentam a nona SEM sétima: C9 = Dó, Mi, Sol, Ré (add9).
 *   Com sétima escreve-se C7(9) ou C7/9.
 * - "7M", "M7", "maj7" e "7+" são sétima maior.
 * - "dim", "°" e "º" são o acorde diminuto com sétima diminuta (C° = Dó, Mi♭, Sol♭, Lá).
 * - "m7(b5)" e "ø" são o meio-diminuto.
 * - Depois da barra, só uma NOTA é baixo invertido (G/B). "7/9" é extensão.
 */
import { Note } from 'tonal';

export type Triad = 'maior' | 'menor' | 'diminuto' | 'aumentado' | 'sus4' | 'sus2' | 'quinta';
export type Seventh = null | '7m' | '7M' | '7d';

export interface Chord {
  /** Como está escrito na cifra (normalizado: ♯ → #, ♭ → b). */
  symbol: string;
  /** Tônica em notação Tonal (C, F#, Bb). */
  root: string;
  /** Tudo o que vem depois da tônica e antes do baixo. */
  suffix: string;
  /** Baixo invertido (nota depois da barra) ou null. */
  bass: string | null;
  triad: Triad;
  fifth: '5P' | '5d' | '5A' | null;
  seventh: Seventh;
  sixth: boolean;
  /** Extensões em intervalos Tonal: '9M', '9m', '9A', '11P', '11A', '13M', '13m'. */
  extensions: string[];
  /** Intervalos a partir da tônica, em notação Tonal ('1P', '3M', '5P', '7M'...). */
  intervals: string[];
}

const NOTE_RE = /^([A-G])([#b]{0,2})$/;
const ROOT_RE = /^([A-G](?:##|bb|#|b)?)(.*)$/;

/** Peças que podem aparecer depois da tônica. A ordem importa (mais longas primeiro). */
const TOKEN_RE =
  /maj7|maj9|maj|min|dim7|dim|aug|sus4|sus2|sus|add|7M|M7|7\+|[#b+\-]?(?:13|11|9|7|6|5|4|2)|ø|°|º|m|M|-|\+|\(|\)|\/|,|\s/y;

export function normalizeSymbol(raw: string): string {
  return raw.trim().replace(/♯/g, '#').replace(/♭/g, 'b');
}

/** Nome do acorde como chave (correções, acordes sabidos): sem espaços, com #/b. */
export function chordKey(simbolo: string): string {
  return normalizeSymbol(simbolo).replace(/\s+/g, '');
}

export function isNoteName(s: string): boolean {
  return NOTE_RE.test(s);
}

interface SuffixInfo {
  triad: Triad;
  fifth: '5P' | '5d' | '5A' | null;
  seventh: Seventh;
  sixth: boolean;
  extensions: string[];
}

function parseSuffix(suffix: string): SuffixInfo | null {
  let triad: Triad = 'maior';
  let fifth: '5P' | '5d' | '5A' | null = '5P';
  let seventh: Seventh = null;
  let sixth = false;
  let halfDim = false;
  let dim = false;
  let aug = false;
  let powerChord = false;
  let afterAdd = false;
  const extensions = new Set<string>();
  let numbersSeen = 0;

  const addExt = (iv: string) => extensions.add(iv);

  let pos = 0;
  TOKEN_RE.lastIndex = 0;
  while (pos < suffix.length) {
    TOKEN_RE.lastIndex = pos;
    const m = TOKEN_RE.exec(suffix);
    if (!m || m.index !== pos) return null;
    const tok = m[0];
    pos += tok.length;
    const atStart = m.index === 0;

    switch (tok) {
      case 'maj':
      case 'M':
        // "CM" = maior; "CM7"/"Cmaj7" tratados pelos tokens próprios.
        if (!atStart && tok === 'M' && seventh === null) {
          // "C7M" já é token; um "M" solto depois de algo é estranho.
          return null;
        }
        continue;
      case 'maj7':
      case '7M':
      case 'M7':
      case '7+':
        seventh = '7M';
        numbersSeen++;
        continue;
      case 'maj9':
        seventh = '7M';
        addExt('9M');
        numbersSeen++;
        continue;
      case 'm':
      case 'min':
        if (!atStart) return null;
        triad = 'menor';
        continue;
      case '-':
        if (!atStart) continue; // separador, ex.: "7-9" já cai em "-9"
        triad = 'menor';
        continue;
      case 'dim':
      case 'dim7':
      case '°':
      case 'º':
        dim = true;
        if (tok === 'dim7') seventh = '7d';
        continue;
      case 'ø':
        halfDim = true;
        continue;
      case 'aug':
        aug = true;
        continue;
      case '+':
        aug = true;
        continue;
      case 'sus':
      case 'sus4':
        triad = 'sus4';
        continue;
      case 'sus2':
        triad = 'sus2';
        continue;
      case 'add':
        afterAdd = true;
        continue;
      case '(':
      case ')':
      case '/':
      case ',':
      case ' ':
        continue;
    }

    // Números, com ou sem alteração.
    const alt = /^[#b+\-]/.test(tok) ? tok[0] : '';
    const num = Number(alt ? tok.slice(1) : tok);
    const sharp = alt === '#' || alt === '+';
    const flat = alt === 'b' || alt === '-';
    numbersSeen++;

    switch (num) {
      case 2:
        if (alt) return null;
        addExt('9M');
        break;
      case 4:
        if (alt) return null;
        if (afterAdd) addExt('11P');
        else triad = 'sus4';
        break;
      case 5:
        if (flat) fifth = '5d';
        else if (sharp) fifth = '5A';
        else powerChord = true;
        break;
      case 6:
        if (flat) addExt('13m');
        else sixth = true;
        break;
      case 7:
        if (alt === '#' || alt === '+') seventh = '7M';
        else if (alt) return null;
        else seventh = dim ? '7d' : '7m';
        break;
      case 9:
        addExt(flat ? '9m' : sharp ? '9A' : '9M');
        break;
      case 11:
        addExt(sharp ? '11A' : '11P');
        break;
      case 13:
        addExt(flat ? '13m' : '13M');
        break;
      default:
        return null;
    }
    afterAdd = false;
  }

  if (powerChord) {
    if (numbersSeen !== 1 || triad !== 'maior') return null;
    triad = 'quinta';
  }

  if (halfDim) {
    triad = 'diminuto';
    fifth = '5d';
    seventh = '7m';
  } else if (dim) {
    triad = 'diminuto';
    fifth = '5d';
    if (seventh === null || seventh === '7m') seventh = '7d';
  } else if (triad === 'menor' && fifth === '5d' && seventh === '7m') {
    // m7(b5): meio-diminuto
    triad = 'diminuto';
  } else if (aug) {
    triad = 'aumentado';
    fifth = '5A';
  } else if (triad === 'maior' && fifth === '5A') {
    triad = 'aumentado';
  }

  return { triad, fifth, seventh, sixth, extensions: [...extensions] };
}

const THIRD: Record<Triad, string | null> = {
  maior: '3M',
  aumentado: '3M',
  menor: '3m',
  diminuto: '3m',
  sus4: '4P',
  sus2: '2M',
  quinta: null,
};

function buildIntervals(info: SuffixInfo): string[] {
  const out = ['1P'];
  const third = THIRD[info.triad];
  if (third) out.push(third);
  if (info.fifth) out.push(info.fifth);
  if (info.sixth) out.push('6M');
  if (info.seventh) out.push(info.seventh);
  const order = ['9m', '9M', '9A', '11P', '11A', '13m', '13M'];
  for (const ext of order) if (info.extensions.includes(ext)) out.push(ext);
  return out;
}

/** Lê um acorde. Devolve null se não for um acorde reconhecível. */
export function parseChord(raw: string): Chord | null {
  const symbol = normalizeSymbol(raw);
  if (!symbol) return null;

  const m = ROOT_RE.exec(symbol);
  if (!m) return null;
  const root = m[1];
  let rest = m[2];
  let bass: string | null = null;

  // Baixo invertido: a ÚLTIMA barra seguida de uma nota (G/B, F7M/C, Am7/G).
  const slash = rest.lastIndexOf('/');
  if (slash >= 0) {
    const after = rest.slice(slash + 1);
    if (isNoteName(after)) {
      bass = after;
      rest = rest.slice(0, slash);
    }
  }

  const info = parseSuffix(rest);
  if (!info) return null;

  return {
    symbol,
    root,
    suffix: rest,
    bass,
    ...info,
    intervals: buildIntervals(info),
  };
}

export function isChord(token: string): boolean {
  return parseChord(token) !== null;
}

/** Notas do acorde (classes de altura, grafia correta), começando pelo baixo. */
export function chordNotes(chord: Chord): string[] {
  const notes = chord.intervals.map((iv) => Note.transpose(chord.root, iv));
  if (chord.bass) {
    const bassChroma = Note.chroma(chord.bass);
    const rest = notes.filter((n) => Note.chroma(n) !== bassChroma);
    return [chord.bass, ...rest];
  }
  return notes;
}

export function chroma(note: string): number {
  const c = Note.chroma(note);
  if (c === undefined || Number.isNaN(c)) throw new Error(`Nota inválida: ${note}`);
  return c;
}

/* ------------------------------------------------------------------ */
/* Nomes em português                                                  */
/* ------------------------------------------------------------------ */

const PT_LETTER: Record<string, string> = {
  C: 'Dó',
  D: 'Ré',
  E: 'Mi',
  F: 'Fá',
  G: 'Sol',
  A: 'Lá',
  B: 'Si',
};

function accidentalSymbol(acc: string): string {
  return acc.replace(/#/g, '♯').replace(/b/g, '♭');
}

/** "F#" → "Fá♯", "Bb" → "Si♭". */
export function ptNote(note: string): string {
  const m = NOTE_RE.exec(note);
  if (!m) return note;
  return PT_LETTER[m[1]] + accidentalSymbol(m[2]);
}

/** "F#" → "F♯", "Bb" → "B♭" (para rótulos curtos, como os botões da sanfona). */
export function prettyNote(note: string): string {
  const m = NOTE_RE.exec(note);
  if (!m) return note;
  return m[1] + accidentalSymbol(m[2]);
}

/** Troca # e b por ♯ e ♭ num símbolo de acorde inteiro, para exibição. */
export function prettySymbol(symbol: string): string {
  return symbol.replace(/([A-G])(#|b)/g, (_, l: string, a: string) => l + accidentalSymbol(a));
}

const EXT_NAME: Record<string, string> = {
  '9M': 'nona',
  '9m': 'nona menor',
  '9A': 'nona aumentada',
  '11P': 'décima primeira',
  '11A': 'décima primeira aumentada',
  '13M': 'décima terceira',
  '13m': 'décima terceira menor',
};

function joinPt(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return items.slice(0, -1).join(', ') + ' e ' + items[items.length - 1];
}

/** Descrição por extenso: "Fá com sétima maior, baixo em Dó". */
export function describeChord(chord: Chord): string {
  const head = [ptNote(chord.root)];
  const withs: string[] = [];

  switch (chord.triad) {
    case 'menor':
      head.push('menor');
      break;
    case 'diminuto':
      head.push(chord.seventh === '7m' ? 'meio-diminuto' : 'diminuto');
      break;
    case 'aumentado':
      head.push('aumentado');
      break;
    case 'sus4':
      withs.push('quarta');
      break;
    case 'sus2':
      withs.push('segunda');
      break;
    case 'quinta':
      withs.push('quinta (sem terça)');
      break;
    default:
      break;
  }

  if (chord.triad !== 'diminuto' && chord.fifth === '5d') withs.push('quinta diminuta');
  if (chord.triad !== 'aumentado' && chord.fifth === '5A') withs.push('quinta aumentada');
  if (chord.sixth) withs.push('sexta');
  if (chord.seventh === '7m' && chord.triad !== 'diminuto') withs.push('sétima');
  if (chord.seventh === '7M') withs.push('sétima maior');
  for (const ext of chord.extensions) withs.push(EXT_NAME[ext] ?? ext);

  if (chord.triad === 'maior' && withs.length === 0) head.push('maior');

  let text = head.join(' ');
  if (withs.length) text += ' com ' + joinPt(withs);
  if (chord.bass) text += `, baixo em ${ptNote(chord.bass)}`;
  return text;
}
