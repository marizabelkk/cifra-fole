import { describe, expect, it } from 'vitest';
import bondade from './__fixtures__/bondade-de-deus.txt?raw';
import { EXAMPLE_SONG } from '../storage/exampleSong';
import {
  lyricLineCount,
  parseChordLine,
  parseSheet,
  placeTokens,
  type ChordToken,
  type SheetLine,
} from './parser';

type ChordsLine = Extract<SheetLine, { kind: 'chords' }>;

const chordLines = (lines: SheetLine[]) => lines.filter((l): l is ChordsLine => l.kind === 'chords');
const symbols = (l: ChordsLine) =>
  l.tokens.filter((t): t is ChordToken => t.kind === 'chord').map((t) => t.text);
const positions = (l: ChordsLine) =>
  l.tokens.filter((t): t is ChordToken => t.kind === 'chord').map((t) => [t.text, t.column]);

/** Suja o texto como o Cifra Club costuma fazer: BOM, zero-width e NBSP. */
function dirty(text: string): string {
  return (
    '﻿' +
    text
      .split('\n')
      .map((line, i) => (i % 3 === 0 ? line.replace(/ {2}/g, '  ') : line))
      .map((line, i) => (i % 4 === 1 ? '​' + line : line))
      .join('\r\n')
  );
}

describe('parseChordLine', () => {
  it('reconhece linha só de acordes com a coluna de cada um', () => {
    const tokens = parseChordLine('      F7M/C      C')!;
    expect(tokens.map((t) => [t.text, t.column])).toEqual([
      ['F7M/C', 6],
      ['C', 17],
    ]);
  });

  it('aceita "( C9 C C4 )" e "(C9 C C4)" com os parênteses como enfeite', () => {
    expect(parseChordLine('( C9  C  C4 )')!.map((t) => t.kind)).toEqual([
      'text', 'chord', 'chord', 'chord', 'text',
    ]);
    const colado = parseChordLine('(C9 C C4)')!;
    expect(colado.map((t) => [t.text, t.column])).toEqual([
      ['(', 0], ['C9', 1], ['C', 4], ['C4', 6], [')', 8],
    ]);
  });

  it('aceita barras de compasso e repetição', () => {
    expect(parseChordLine('| C  G | Am  F |  x2')).not.toBeNull();
  });

  it('NÃO trata letra como acordes, mesmo começando com "A" ou "E"', () => {
    expect(parseChordLine('A sanfona chamando')).toBeNull();
    expect(parseChordLine('E agora, vamos?')).toBeNull();
    expect(parseChordLine('Eu vou cantar a canção')).toBeNull();
  });
});

describe('parseSheet: Sanfona na Varanda (música de exemplo)', () => {
  const sheet = parseSheet(EXAMPLE_SONG.texto);

  it('acha as 4 partes', () => {
    expect(sheet.sections.map((s) => s.label)).toEqual(['Intro', 'Primeira Parte', 'Refrão', 'Final']);
  });

  it('acha os 8 acordes', () => {
    expect(sheet.chords).toEqual(['C', 'C4', 'F7M/C', 'G/B', 'Am7', 'G6', 'C/E', 'C9']);
  });

  it('conta linhas cantadas por parte (0 = só acordes)', () => {
    expect(sheet.sections.map(lyricLineCount)).toEqual([0, 4, 4, 0]);
  });

  it('acordes do [Intro] na mesma linha da seção', () => {
    const intro = chordLines(sheet.sections[0].lines);
    expect(intro).toHaveLength(1);
    expect(symbols(intro[0])).toEqual(['C', 'C4', 'C', 'C4']);
  });

  it('cada acorde fica em cima da sílaba certa', () => {
    const lines = chordLines(sheet.sections[1].lines);
    // "      F7M/C             C" sobre "Tem cheiro de café pela casa inteira"
    const l = lines[1];
    expect(l.lyrics).toBe('Tem cheiro de café pela casa inteira');
    expect(positions(l)).toEqual([
      ['F7M/C', 6],
      ['C', 24],
    ]);
    expect(l.lyrics!.slice(6)).toMatch(/^eiro de café/);
    expect(l.lyrics!.slice(24)).toMatch(/^casa/);
  });
});

describe('parseSheet: cifra real do Cifra Club (letra disfarçada)', () => {
  const sheet = parseSheet(bondade);

  it('a letra da fixture é só "la..." (nenhum texto de terceiros no repositório)', () => {
    const letras = sheet.sections
      .flatMap((s) => s.lines)
      .flatMap((l) => (l.kind === 'chords' && l.lyrics !== null ? [l.lyrics] : l.kind === 'lyrics' ? [l.text] : []));
    expect(letras).toHaveLength(55);
    for (const letra of letras) expect(letra).toMatch(/^[la ,_]+$/);
  });

  it('reconhece "Intro]" mesmo sem o colchete de abertura', () => {
    expect(sheet.sections[0].label).toBe('Intro');
    expect(symbols(chordLines(sheet.sections[0].lines)[0])).toEqual(['C', 'C4', 'C', 'C4']);
  });

  it('acha as seções na ordem', () => {
    expect(sheet.sections.map((s) => s.label)).toEqual([
      'Intro',
      'Primeira Parte',
      'Refrão',
      'Segunda Parte',
      'Refrão',
      'Ponte',
      'Refrão Final',
    ]);
  });

  it('conta as linhas cantadas de cada seção', () => {
    expect(sheet.sections.map(lyricLineCount)).toEqual([0, 7, 5, 7, 10, 16, 10]);
  });

  it('acha os 9 acordes diferentes, na ordem em que aparecem', () => {
    // O doc de critérios cita 8; esta versão colada também tem um "G" na Segunda Parte.
    expect(sheet.chords).toEqual(['C', 'C4', 'F7M/C', 'G/B', 'Am7', 'G6', 'G', 'C9', 'C/E']);
  });

  it('nenhuma linha de letra foi confundida com acordes e vice-versa', () => {
    for (const s of sheet.sections) {
      for (const l of s.lines) {
        if (l.kind === 'lyrics') expect(parseChordLine(l.text)).toBeNull();
      }
    }
    // Todas as linhas de letra têm acordes em cima (é assim nesta cifra).
    const loose = sheet.sections.flatMap((s) => s.lines).filter((l) => l.kind === 'lyrics');
    expect(loose).toEqual([]);
  });

  it('linhas "( C9  C  C4 )" e "( C  C9  C  C4 )" ficam como linhas só de acordes', () => {
    const refrao2 = sheet.sections[4];
    const soAcordes = chordLines(refrao2.lines).filter((l) => l.lyrics === null);
    expect(soAcordes.map(symbols)).toEqual([
      ['C9', 'C', 'C4'],
      ['C', 'C9', 'C', 'C4'],
    ]);
  });

  it('mantém a posição de cada acorde sobre a letra', () => {
    const primeira = chordLines(sheet.sections[1].lines);
    expect(primeira[0].lyrics).toBe('la lal, alal');
    expect(positions(primeira[0])).toEqual([['C', 9]]);
    expect(primeira[1].lyrics).toBe('lal alala lalal alala');
    expect(positions(primeira[1])).toEqual([['F7M/C', 6], ['C', 17]]);
    expect(primeira[4].lyrics).toBe('lalal alalal al alalala');
    expect(positions(primeira[4])).toEqual([['Am7', 19], ['F7M/C', 24]]);
    expect(primeira[6].lyrics).toBe('la lalalala la lalalal al alal');
    expect(positions(primeira[6])).toEqual([['F7M/C', 9], ['G6', 19], ['C', 27]]);
  });

  it('acorde sobre letra recuada e sobre linha curta', () => {
    const refrao = chordLines(sheet.sections[2].lines);
    expect(refrao[0].lyrics).toBe('      la lala la lala lalal');
    expect(positions(refrao[0])).toEqual([['F7M/C', 0], ['C', 23]]);
    expect(refrao[2].lyrics).toBe('lal ala');
    expect(positions(refrao[2])).toEqual([['G6', 4]]);
  });

  it('o mesmo resultado com caracteres invisíveis (BOM, U+200B, NBSP, CRLF)', () => {
    const sujo = dirty(bondade);
    expect(sujo).not.toBe(bondade);
    const resultado = parseSheet(sujo);
    expect(resultado.cleaned).toBeGreaterThan(20);
    expect(resultado.sections).toEqual(sheet.sections);
    expect(resultado.chords).toEqual(sheet.chords);
  });
});

describe('parseSheet: outros formatos', () => {
  it('lê "Tom: G" do cabeçalho do Cifra Club', () => {
    const s = parseSheet('Asa Branca\nLuiz Gonzaga\nTom: G\n\n[Intro] G  D7  G');
    expect(s.writtenKey).toBe('G');
    expect(s.sections[0].label).toBeNull();
    expect(s.sections[1].label).toBe('Intro');
  });

  it('reconhece tablatura e não confunde com acordes', () => {
    const s = parseSheet('[Tab - Intro]\nE|-------0---|\nB|---1-------|\n\n[Refrão]\nC\nletra');
    expect(s.sections[0].lines.map((l) => l.kind)).toEqual(['tab', 'tab']);
    expect(s.chords).toEqual(['C']);
  });

  it('linha de acordes seguida de linha vazia fica sem letra', () => {
    const s = parseSheet('[Intro]\nC  G\n\nletra solta');
    const lines = s.sections[0].lines;
    expect(lines[0]).toMatchObject({ kind: 'chords', lyrics: null });
    expect(lines[2]).toEqual({ kind: 'lyrics', text: 'letra solta' });
  });
});

describe('placeTokens (transposição sem desalinhar)', () => {
  it('mantém as colunas quando os acordes cabem', () => {
    const tokens = parseChordLine('F7M/C      C')!;
    const placed = placeTokens(tokens, (t) => (t.text === 'C' ? 'D' : 'G7M/D'));
    expect(placed.map((p) => [p.text, p.column])).toEqual([
      ['G7M/D', 0],
      ['D', 11],
    ]);
  });

  it('empurra o próximo acorde só quando encostaria no anterior', () => {
    const tokens = parseChordLine('C G')!;
    const placed = placeTokens(tokens, (t) => (t.text === 'C' ? 'C#m7' : 'G#'));
    expect(placed.map((p) => [p.text, p.column])).toEqual([
      ['C#m7', 0],
      ['G#', 5],
    ]);
  });

  it('parêntese colado continua colado', () => {
    const tokens = parseChordLine('(C9 C)')!;
    const placed = placeTokens(tokens, (t) => (t.kind === 'chord' ? t.text.replace('C', 'C#') : t.text));
    expect(placed.map((p) => [p.text, p.column])).toEqual([
      ['(', 0], ['C#9', 1], ['C#', 5], [')', 7],
    ]);
  });
});
