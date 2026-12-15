/**
 * Parser de cifra no formato do Cifra Club (RF02, RF03, RF04).
 *
 *   [Refrão]                        ← seção
 *   F7M/C                  C        ← linha de acordes (a coluna de cada um importa)
 *         És fiel em todo tempo     ← letra, cantada embaixo dos acordes
 *   ( C9  C  C4 )                   ← linha só de acordes, com enfeites
 *
 * Parser próprio: o ChordSheetJS não reconhece a notação brasileira (F7M, C4)
 * nem linhas como "( C9 C C4 )", e perde a coluna exata de cada acorde.
 */
import { parseChord, type Chord } from './chords';
import { sanitize } from './sanitize';

export interface ChordToken {
  kind: 'chord';
  text: string;
  column: number;
  chord: Chord;
}

export interface TextToken {
  kind: 'text';
  text: string;
  column: number;
}

export type LineToken = ChordToken | TextToken;

export type SheetLine =
  /** Linha de acordes; `lyrics` é a letra logo abaixo, ou null se for só acordes. */
  | { kind: 'chords'; tokens: LineToken[]; lyrics: string | null }
  | { kind: 'lyrics'; text: string }
  | { kind: 'tab'; text: string }
  | { kind: 'blank' };

export interface Section {
  /** Nome da seção como escrito ("Intro", "Refrão"), ou null antes da primeira seção. */
  label: string | null;
  lines: SheetLine[];
  /** Título com "Tab" ("[Tab - Intro]"). */
  isTab: boolean;
  /** Blocos de tablatura da seção, em ordem. As linhas continuam em `lines`. */
  tabBlocks: TabBlock[];
}

/** Trecho de `lines` (pontas incluídas) com a tablatura, os acordes de cima e "Parte 1 de 2". */
export interface TabBlock {
  start: number;
  end: number;
}

export interface ParsedSheet {
  sections: Section[];
  /** Acordes diferentes, na ordem em que aparecem pela primeira vez. */
  chords: string[];
  /** Tom escrito na cifra ("Tom: C"), se houver. */
  writtenKey: string | null;
  /** Quantos caracteres invisíveis foram limpos. */
  cleaned: number;
  /** Texto depois da limpeza (é este que é salvo). */
  text: string;
}

/** Enfeites aceitos numa linha de acordes: parênteses, barras de compasso, repetições. */
const DECORATION_RE = /^(?:\(|\)|\[|\]|\|+|\|\|:|:\|\||-|–|—|\/|,|\.{2,}|%|\*|x\d+|\d+x|\(\d+x\)|\(x\d+\))$/i;

const SECTION_RE = /^\s*\[([^\]]{1,40})\]\s*(.*)$/;
/** Seção sem o colchete de abertura (acontece ao copiar só parte do texto): "Intro] C C4". */
const SECTION_NO_OPEN_RE = /^\s*([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9ºª°.\- ]{0,29})\]\s*(.*)$/;
const KEY_RE = /^\s*tom\s*:\s*([A-G][#b♯♭]?m?)(?![A-Za-z0-9])/i;

/**
 * Linha de tablatura: nome da corda, "|" ou "-", e daí em diante só traços, casas e
 * técnicas (h p / \ b r x ~, e também t s ^ ( ) < >). Depois da última "|" pode haver um
 * recado curto ("| 2x", "| repete").
 */
const TAB_RE = /^\s*[A-Ga-g][#b♯♭]?\s*[|-][-\d|hpbrxts~/\\^()<>.*:\s]*(?:\|[^|-]{0,20})?$/i;
/** Linha auxiliar de um bloco: "Parte 1 de 2". */
const TAB_PART_RE = /^\s*\(?\s*parte\s+\d+\s*(?:de|\/)\s*\d+\s*\)?\s*:?\s*$/i;
/** "Tab" ou "Tablatura" como palavra inteira no título (sem lookbehind: falha em iPhone antigo). */
const TAB_WORD_RE = /(^|[^\p{L}\d])tab(?:s|laturas?)?(?![\p{L}\d])/iu;
/** Menos linhas seguidas que isto não formam um bloco. */
const TAB_BLOCK_MIN = 4;

export function isTabLine(line: string): boolean {
  return TAB_RE.test(line) && /-{2,}/.test(line);
}

function findTabBlocks(lines: SheetLine[]): TabBlock[] {
  const isPart = (l: SheetLine | undefined) => l?.kind === 'lyrics' && TAB_PART_RE.test(l.text);
  const isChords = (l: SheetLine | undefined) => l?.kind === 'chords' && l.lyrics === null;
  const blocks: TabBlock[] = [];
  let i = 0;
  while (i < lines.length) {
    if (lines[i].kind !== 'tab') {
      i++;
      continue;
    }
    const first = i;
    while (lines[i]?.kind === 'tab') i++;
    if (i - first < TAB_BLOCK_MIN) continue;

    // Para cima: uma linha de acordes e as "Parte 1 de 2", em qualquer ordem.
    const limit = blocks.length ? blocks[blocks.length - 1].end + 1 : 0;
    let start = first;
    let hasChords = false;
    while (start > limit) {
      const prev = lines[start - 1];
      if (isChords(prev) && !hasChords) hasChords = true;
      else if (!isPart(prev)) break;
      start--;
    }
    // Para baixo: só as "Parte 1 de 2" que não são o começo do bloco seguinte.
    let end = i - 1;
    while (isPart(lines[end + 1])) end++;
    const next = lines[end + 1];
    if (next?.kind === 'tab' || isChords(next)) end = i - 1;
    blocks.push({ start, end });
  }
  return blocks;
}

/**
 * Título para quando a tablatura está escondida: sem o "Tab" ("Tab - Intro" → "Intro") se a
 * seção só tem tablatura; com letra ou sem bloco, o título como escrito. Null se não sobra nada.
 */
export function labelWithoutTab(section: Section): string | null {
  const { label, lines, tabBlocks, isTab } = section;
  if (label === null || !isTab || tabBlocks.length === 0) return label;
  const temLetra = lines.some(
    (l, i) =>
      (l.kind === 'lyrics' || (l.kind === 'chords' && l.lyrics !== null)) &&
      !tabBlocks.some((b) => i >= b.start && i <= b.end),
  );
  if (temLetra) return label;
  const limpo = label
    .replace(TAB_WORD_RE, '$1')
    .replace(/\(\s*\)/g, '')
    .replace(/^[\s\-–—:/]+|[\s\-–—:/]+$/g, '');
  return limpo || null;
}

/** Separa uma linha em pedaços com a coluna de cada um; abre "(C9" em "(" + "C9". */
function splitTokens(line: string, offset = 0): { text: string; column: number }[] {
  const out: { text: string; column: number }[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(line))) {
    let text = m[0];
    let column = m.index + offset;
    while (text.length > 1 && /^[([]/.test(text) && !DECORATION_RE.test(text)) {
      out.push({ text: text[0], column });
      text = text.slice(1);
      column++;
    }
    const tail: { text: string; column: number }[] = [];
    while (text.length > 1 && /[)\]]$/.test(text) && !DECORATION_RE.test(text)) {
      tail.unshift({ text: text[text.length - 1], column: column + text.length - 1 });
      text = text.slice(0, -1);
    }
    out.push({ text, column }, ...tail);
  }
  return out;
}

/** Se a linha for só de acordes (e enfeites), devolve os tokens; senão, null. */
export function parseChordLine(line: string, offset = 0): LineToken[] | null {
  const raw = splitTokens(line, offset);
  if (raw.length === 0) return null;
  const tokens: LineToken[] = [];
  let chords = 0;
  for (const t of raw) {
    const chord = parseChord(t.text);
    if (chord) {
      tokens.push({ kind: 'chord', text: chord.symbol, column: t.column, chord });
      chords++;
    } else if (DECORATION_RE.test(t.text)) {
      tokens.push({ kind: 'text', text: t.text, column: t.column });
    } else {
      return null;
    }
  }
  return chords > 0 ? tokens : null;
}

interface SectionHeader {
  label: string;
  rest: string;
  restOffset: number;
}

function parseSectionHeader(line: string): SectionHeader | null {
  const full = SECTION_RE.exec(line);
  const m = full ?? SECTION_NO_OPEN_RE.exec(line);
  if (!m) return null;
  const label = m[1].trim();
  if (!label) return null;
  const rest = m[2];
  const restOffset = line.length - rest.length;
  // "Intro] C C4" só é seção se o que vem depois for vazio ou acordes.
  if (!full && rest.trim() && !parseChordLine(rest)) return null;
  return { label, rest, restOffset };
}

function isBlank(line: string | undefined): boolean {
  return line === undefined || line.trim() === '';
}

export function parseSheet(input: string): ParsedSheet {
  const { text, cleaned } = sanitize(input);
  const lines = text.split('\n');
  const sections: Pick<Section, 'label' | 'lines'>[] = [];
  let current: Pick<Section, 'label' | 'lines'> = { label: null, lines: [] };
  let writtenKey: string | null = null;

  const pushLine = (l: SheetLine) => {
    if (l.kind === 'blank') {
      const prev = current.lines[current.lines.length - 1];
      if (!prev || prev.kind === 'blank') return; // sem brancos duplicados ou no começo
    }
    current.lines.push(l);
  };

  const startSection = (label: string) => {
    if (current.lines.length || current.label !== null) sections.push(current);
    current = { label, lines: [] };
  };

  const looksLikeLyrics = (line: string | undefined): line is string =>
    !isBlank(line) &&
    !parseSectionHeader(line!) &&
    !parseChordLine(line!) &&
    !isTabLine(line!) &&
    !TAB_PART_RE.test(line!) &&
    !KEY_RE.test(line!);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (isBlank(line)) {
      pushLine({ kind: 'blank' });
      continue;
    }

    const key = KEY_RE.exec(line);
    if (key) {
      writtenKey = key[1].replace('♯', '#').replace('♭', 'b');
      continue;
    }

    const header = parseSectionHeader(line);
    if (header) {
      startSection(header.label);
      if (header.rest.trim()) {
        const tokens = parseChordLine(header.rest, 0);
        if (tokens) pushLine({ kind: 'chords', tokens, lyrics: null });
        else pushLine({ kind: 'lyrics', text: header.rest });
      }
      continue;
    }

    if (isTabLine(line)) {
      pushLine({ kind: 'tab', text: line });
      continue;
    }

    const tokens = parseChordLine(line);
    if (tokens) {
      const next = lines[i + 1];
      if (looksLikeLyrics(next)) {
        pushLine({ kind: 'chords', tokens, lyrics: next });
        i++;
      } else {
        pushLine({ kind: 'chords', tokens, lyrics: null });
      }
      continue;
    }

    pushLine({ kind: 'lyrics', text: line });
  }
  sections.push(current);

  // Tira brancos no fim de cada seção e seções vazias sem nome.
  const cleanSections = sections
    .map((s) => {
      const ls = [...s.lines];
      while (ls.length && ls[ls.length - 1].kind === 'blank') ls.pop();
      return {
        ...s,
        lines: ls,
        isTab: s.label !== null && TAB_WORD_RE.test(s.label),
        tabBlocks: findTabBlocks(ls),
      };
    })
    .filter((s) => s.label !== null || s.lines.length > 0);

  return {
    sections: cleanSections,
    chords: uniqueChords(cleanSections),
    writtenKey,
    cleaned,
    text,
  };
}

export function uniqueChords(sections: Section[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of sections)
    for (const l of s.lines)
      if (l.kind === 'chords')
        for (const t of l.tokens)
          if (t.kind === 'chord' && !seen.has(t.text)) {
            seen.add(t.text);
            out.push(t.text);
          }
  return out;
}

/** Quantas linhas cantadas a seção tem (0 = só acordes). */
export function lyricLineCount(section: Section): number {
  return section.lines.filter(
    (l) => (l.kind === 'chords' && l.lyrics !== null) || l.kind === 'lyrics',
  ).length;
}

export interface PlacedToken<T extends LineToken = LineToken> {
  token: T;
  text: string;
  column: number;
}

/**
 * Recalcula as colunas depois de trocar o texto dos tokens (ex.: transposição).
 * Cada token fica na coluna original; só anda para a direita se o anterior
 * ficou maior e encostaria nele.
 */
export function placeTokens(tokens: LineToken[], mapText: (t: LineToken) => string): PlacedToken[] {
  const out: PlacedToken[] = [];
  let prevOrigEnd = -1;
  let prevNewEnd = -1;
  for (const token of tokens) {
    const text = mapText(token);
    const origGap = token.column - prevOrigEnd;
    const minColumn = prevNewEnd < 0 ? 0 : prevNewEnd + (origGap > 0 ? 1 : 0);
    const column = Math.max(token.column, minColumn);
    out.push({ token, text, column });
    prevOrigEnd = token.column + token.text.length;
    prevNewEnd = column + text.length;
  }
  return out;
}
