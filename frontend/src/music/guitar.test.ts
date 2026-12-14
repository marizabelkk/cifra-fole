import { describe, expect, it } from 'vitest';
import { parseChord } from './chords';
import { fretsToText, guitarShape, shapeMatches, shapeQuality } from './guitar';

const shape = (s: string) => guitarShape(parseChord(s)!);
const text = (s: string) => {
  const sh = shape(s);
  return sh ? fretsToText(sh.frets) : null;
};

describe('guitarShape: tabela de formas conhecidas', () => {
  it.each([
    ['C', 'x 3 2 0 1 0'],
    ['C4', 'x 3 3 0 1 1'],
    ['C9', 'x 3 2 0 3 0'],
    ['F7M/C', 'x 3 3 2 1 0'], // igual ao diagrama do design
    ['G/B', 'x 2 0 0 0 3'],
    ['Am7', 'x 0 2 0 1 0'],
    ['G6', '3 2 0 0 0 0'],
    ['C/E', '0 3 2 0 1 0'],
    ['G', '3 2 0 0 0 3'],
    ['D/F#', '2 0 0 2 3 2'],
  ])('%s → %s', (symbol, frets) => {
    expect(text(symbol)).toBe(frets);
  });

  it('acordes abertos começam na casa 1', () => {
    expect(shape('F7M/C')!.baseFret).toBe(1);
  });
});

describe('guitarShape: pestanas móveis', () => {
  it('Bm = pestana na 2ª casa, formato de Lá', () => {
    const sh = shape('Bm')!;
    expect(fretsToText(sh.frets)).toBe('x 2 4 4 3 2');
    expect(sh.barre).toEqual({ fret: 2, from: 1, to: 5 });
  });

  it('F = pestana na 1ª casa, formato de Mi', () => {
    const sh = shape('F')!;
    expect(fretsToText(sh.frets)).toBe('1 3 3 2 1 1');
    expect(sh.barre).toEqual({ fret: 1, from: 0, to: 5 });
  });

  it('D (xx0232) não tem pestana: são dedos separados', () => {
    expect(shape('D')!.barre).toBeNull();
  });

  it('acorde mais para cima no braço mostra a casa inicial', () => {
    const sh = shape('Ebm7')!;
    expect(sh.baseFret).toBeGreaterThan(1);
  });

  it('transposto de C para D: todos os acordes têm forma', () => {
    for (const s of ['D', 'D4', 'G7M/D', 'A/C#', 'Bm7', 'A6', 'D/F#', 'D9']) {
      expect(shape(s), s).not.toBeNull();
    }
  });
});

describe('guitarShape: toda forma toca as notas certas', () => {
  const roots = ['C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  const suffixes = ['', 'm', '7', 'm7', '7M', '6', 'm6', '4', '7(4)', '9', '°', 'm7(b5)', '5'];
  for (const root of roots) {
    for (const suffix of suffixes) {
      const symbol = root + suffix;
      it(symbol, () => {
        const chord = parseChord(symbol)!;
        const sh = guitarShape(chord);
        expect(sh, `${symbol} sem forma`).not.toBeNull();
        expect(shapeMatches(sh!.frets, chord)).toBe(true);
      });
    }
  }

  it.each(['G/B', 'C/E', 'F7M/C', 'Am/G', 'C/G', 'D/F#', 'A/C#', 'E/G#', 'Am7/G', 'G7/B'])(
    'inversão %s: baixo certo na corda mais grave',
    (symbol) => {
      const chord = parseChord(symbol)!;
      const sh = guitarShape(chord);
      expect(sh).not.toBeNull();
      expect(shapeMatches(sh!.frets, chord)).toBe(true);
    },
  );
});

describe('sem forma: o painel mostra só as notas', () => {
  it('acorde sem família conhecida devolve null', () => {
    const chord = parseChord('C7M(#11)')!;
    expect(shapeQuality(chord)).toBeNull();
    expect(guitarShape(chord)).toBeNull();
  });
});
