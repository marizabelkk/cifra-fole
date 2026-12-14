import { describe, expect, it } from 'vitest';
import { parseSheet } from '../music/parser';
import {
  chordOccurrences,
  firstOccurrenceByLine,
  nextOccurrence,
  occurrenceAt,
  readingY,
  type ChordLinePosition,
} from './acordeAtual';

const SHEET = `[Intro]
C  C4  C  C4

[Primeira parte]
C
Abre a janela que o sol já vem
      F7M/C            C
Tem cheiro de café pela casa inteira

[Refrão]
F7M/C                  C
Toca, sanfoneiro, toca até o sol raiar
G6
Fim`;

describe('chordOccurrences', () => {
  const occ = chordOccurrences(parseSheet(SHEET));

  it('lista cada acorde na ordem da música, inclusive repetidos', () => {
    expect(occ.map((o) => o.original)).toEqual(['C', 'C4', 'C', 'C4', 'C', 'F7M/C', 'C', 'F7M/C', 'C', 'G6']);
  });

  it('primeira ocorrência de cada linha', () => {
    expect([...firstOccurrenceByLine(occ).values()]).toEqual([0, 4, 5, 7, 9]);
  });
});

describe('occurrenceAt (acorde atual pela posição da rolagem)', () => {
  // Linhas de acordes: Intro (4 acordes), "C" (1), "F7M/C C" (2), "F7M/C C" (2), "G6" (1)
  const lines: ChordLinePosition[] = [
    { top: 100, height: 24, first: 0, count: 4 },
    { top: 200, height: 24, first: 4, count: 1 },
    { top: 260, height: 24, first: 5, count: 2 },
    { top: 380, height: 24, first: 7, count: 2 },
    { top: 440, height: 24, first: 9, count: 1 },
  ];

  it('leitura antes do primeiro acorde: o primeiro', () => {
    expect(occurrenceAt(lines, 50)).toBe(0);
  });

  it('linha com um acorde só', () => {
    expect(occurrenceAt(lines, 200)).toBe(4);
    expect(occurrenceAt(lines, 255)).toBe(4);
  });

  it('linha com vários acordes: avança no caminho até a próxima linha', () => {
    expect(occurrenceAt(lines, 100)).toBe(0);
    expect(occurrenceAt(lines, 125)).toBe(1);
    expect(occurrenceAt(lines, 150)).toBe(2);
    expect(occurrenceAt(lines, 199)).toBe(3);
    expect(occurrenceAt(lines, 260)).toBe(5); // F7M/C
    expect(occurrenceAt(lines, 330)).toBe(6); // C
  });

  it('troca de seção', () => {
    expect(occurrenceAt(lines, 379)).toBe(6);
    expect(occurrenceAt(lines, 380)).toBe(7);
  });

  it('última linha e depois do fim: o último acorde', () => {
    expect(occurrenceAt(lines, 445)).toBe(9);
    expect(occurrenceAt(lines, 5000)).toBe(9);
  });

  it('sem acordes: null', () => {
    expect(occurrenceAt([], 100)).toBeNull();
  });
});

describe('readingY (altura de leitura)', () => {
  it('a 1/3 da tela', () => {
    expect(readingY(1000, 900)).toBe(1300);
  });

  it('desconta o player no topo e a gaveta embaixo', () => {
    // área visível: 812 − 250 − 110 = 452 → 1/3 = 150,67
    expect(readingY(0, 812, 250, 110)).toBeCloseTo(400.67, 1);
  });
});

describe('nextOccurrence (próximo acorde)', () => {
  it('o seguinte na ordem da música', () => {
    expect(nextOccurrence(5, 10)).toBe(6);
  });

  it('no último acorde não há próximo', () => {
    expect(nextOccurrence(9, 10)).toBeNull();
  });

  it('sem acorde atual: o primeiro', () => {
    expect(nextOccurrence(null, 10)).toBe(0);
    expect(nextOccurrence(null, 0)).toBeNull();
  });
});
