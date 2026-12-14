import { describe, expect, it } from 'vitest';
import { chordNotes, describeChord, isChord, parseChord, ptNote } from './chords';

const notes = (s: string) => chordNotes(parseChord(s)!);

describe('parseChord: acordes aceitos', () => {
  it.each([
    'C', 'Am7', 'G6', 'F7M', 'C4', 'C9', 'G/B', 'C/E', 'F7M/C', 'Am', 'G', 'D7', 'Bb',
    'F#m', 'C#m7', 'Ebm', 'Cdim', 'C°', 'Cº', 'Bm7(b5)', 'Bø', 'D7(9)', 'E7/9', 'C7M(9)',
    'Csus4', 'Dsus2', 'A7(4)', 'Caug', 'C+', 'C5', 'Cmaj7', 'CM7', 'C7+', 'Am6', 'G7/B',
    'C(add9)', 'Cadd9', 'C2', 'Am(9)', 'G7(13)', 'D7(b9)', 'E7(#9)', 'F#7(#11)', 'B♭', 'F♯m',
  ])('%s', (symbol) => {
    expect(isChord(symbol)).toBe(true);
  });
});

describe('parseChord: palavras da letra NÃO são acordes', () => {
  it.each(['Abre', 'Eu', 'Deus', 'Dó', 'Tua', 'Bom', 'Ana', 'Cada', 'Fé', 'Gol', 'Do', 'Es', 'H', 'c', 'Bebê', 'Amor', 'Agora'])(
    '%s',
    (word) => {
      expect(isChord(word)).toBe(false);
    },
  );
});

describe('parseChord: estrutura', () => {
  it('F7M/C: tônica Fá, sétima maior, baixo Dó', () => {
    const c = parseChord('F7M/C')!;
    expect(c.root).toBe('F');
    expect(c.suffix).toBe('7M');
    expect(c.bass).toBe('C');
    expect(c.triad).toBe('maior');
    expect(c.seventh).toBe('7M');
  });

  it('E7/9: a barra seguida de número é extensão, não baixo', () => {
    const c = parseChord('E7/9')!;
    expect(c.bass).toBeNull();
    expect(c.seventh).toBe('7m');
    expect(c.extensions).toEqual(['9M']);
  });

  it('normaliza ♯ e ♭', () => {
    expect(parseChord('B♭7')!.root).toBe('Bb');
    expect(parseChord('F♯m')!.root).toBe('F#');
  });
});

describe('chordNotes (convenções brasileiras)', () => {
  it.each([
    ['C', ['C', 'E', 'G']],
    ['Am', ['A', 'C', 'E']],
    ['Am7', ['A', 'C', 'E', 'G']],
    ['G6', ['G', 'B', 'D', 'E']],
    ['F7M', ['F', 'A', 'C', 'E']],
    ['C4', ['C', 'F', 'G']], // 4 troca a terça
    ['C9', ['C', 'E', 'G', 'D']], // 9 sem sétima (add9)
    ['D7(9)', ['D', 'F#', 'A', 'C', 'E']],
    ['Cdim', ['C', 'Eb', 'Gb', 'Bbb']], // diminuto com sétima diminuta
    ['Bm7(b5)', ['B', 'D', 'F', 'A']],
    ['C+', ['C', 'E', 'G#']],
    ['C5', ['C', 'G']],
    ['G/B', ['B', 'G', 'D']], // baixo primeiro
    ['F7M/C', ['C', 'F', 'A', 'E']],
  ])('%s → %j', (symbol, expected) => {
    expect(notes(symbol)).toEqual(expected);
  });
});

describe('nomes em português', () => {
  it('ptNote', () => {
    expect(ptNote('C')).toBe('Dó');
    expect(ptNote('F#')).toBe('Fá♯');
    expect(ptNote('Bb')).toBe('Si♭');
  });

  it.each([
    ['F7M/C', 'Fá com sétima maior, baixo em Dó'],
    ['C', 'Dó maior'],
    ['Am', 'Lá menor'],
    ['Am7', 'Lá menor com sétima'],
    ['G6', 'Sol com sexta'],
    ['C4', 'Dó com quarta'],
    ['C9', 'Dó com nona'],
    ['D7(9)', 'Ré com sétima e nona'],
    ['Cdim', 'Dó diminuto'],
    ['Bm7(b5)', 'Si meio-diminuto'],
    ['G/B', 'Sol maior, baixo em Si'],
  ])('%s → %s', (symbol, text) => {
    expect(describeChord(parseChord(symbol)!)).toBe(text);
  });
});
