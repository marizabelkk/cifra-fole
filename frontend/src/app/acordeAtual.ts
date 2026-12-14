/**
 * Acorde atual e próximo, pela posição da leitura (funções puras, testadas em
 * acordeAtual.test.ts).
 *
 * Cada acorde da cifra é uma "ocorrência", numerada na ordem da música.
 * Durante a rolagem, a linha de acordes que cruza a altura de leitura dá o
 * acorde atual. Numa linha com vários acordes, o atual avança na proporção do
 * caminho entre essa linha e a próxima.
 */
import type { ParsedSheet } from '../music/parser';

export interface ChordOccurrence {
  /** Símbolo ORIGINAL (antes da transposição). */
  original: string;
  section: number;
  line: number;
}

/** Todos os acordes da cifra, na ordem em que aparecem. */
export function chordOccurrences(sheet: ParsedSheet): ChordOccurrence[] {
  const out: ChordOccurrence[] = [];
  sheet.sections.forEach((section, si) => {
    section.lines.forEach((line, li) => {
      if (line.kind !== 'chords') return;
      for (const t of line.tokens) if (t.kind === 'chord') out.push({ original: t.text, section: si, line: li });
    });
  });
  return out;
}

/** Índice da primeira ocorrência de cada linha de acordes, pela chave "seção:linha". */
export function firstOccurrenceByLine(occ: ChordOccurrence[]): Map<string, number> {
  const map = new Map<string, number>();
  occ.forEach((o, i) => {
    const key = `${o.section}:${o.line}`;
    if (!map.has(key)) map.set(key, i);
  });
  return map;
}

export interface ChordLinePosition {
  /** Topo da linha de acordes, em coordenadas da página. */
  top: number;
  height: number;
  /** Primeira ocorrência da linha. */
  first: number;
  /** Quantos acordes a linha tem. */
  count: number;
}

/**
 * Altura de leitura (coordenada da página): 1/3 da área visível, descontando
 * o que cobre a tela em cima (player) e embaixo (gaveta).
 */
export function readingY(scrollY: number, viewportHeight: number, topInset = 0, bottomInset = 0, fraction = 1 / 3) {
  const visible = Math.max(0, viewportHeight - topInset - bottomInset);
  return scrollY + topInset + visible * fraction;
}

/** Ocorrência na altura de leitura (linhas em ordem). Antes da primeira linha: o primeiro acorde. */
export function occurrenceAt(lines: ChordLinePosition[], y: number): number | null {
  if (lines.length === 0) return null;
  let i = -1;
  for (let k = 0; k < lines.length; k++) {
    if (lines[k].top <= y) i = k;
    else break;
  }
  if (i < 0) return lines[0].first;
  const line = lines[i];
  const next = lines[i + 1];
  const span = next ? next.top - line.top : line.height;
  const f = span > 0 ? Math.min(Math.max((y - line.top) / span, 0), 0.999) : 0;
  return line.first + Math.floor(f * line.count);
}

/** Próxima ocorrência, ou null no último acorde. */
export function nextOccurrence(index: number | null, total: number): number | null {
  if (index === null) return total > 0 ? 0 : null;
  return index + 1 < total ? index + 1 : null;
}
