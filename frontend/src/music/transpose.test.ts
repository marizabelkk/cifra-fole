import { describe, expect, it } from 'vitest';
import bondade from './__fixtures__/bondade-de-deus.txt?raw';
import { EXAMPLE_SONG } from '../storage/exampleSong';
import { parseSheet } from './parser';
import {
  detectKey,
  formatKey,
  keyUsesFlats,
  parseKey,
  transposeChord,
  transposeKey,
} from './transpose';

describe('transposeChord', () => {
  it('de C para D (+2) mantém o resto do acorde', () => {
    const song = ['C', 'C4', 'F7M/C', 'G/B', 'Am7', 'G6', 'C/E', 'C9'];
    expect(song.map((c) => transposeChord(c, 2, false))).toEqual([
      'D', 'D4', 'G7M/D', 'A/C#', 'Bm7', 'A6', 'D/F#', 'D9',
    ]);
  });

  it('usa bemóis quando o tom de destino tem bemóis', () => {
    expect(transposeChord('C', 1, true)).toBe('Db');
    expect(transposeChord('G/B', 3, true)).toBe('Bb/D');
    expect(transposeChord('Am7', 1, true)).toBe('Bbm7');
  });

  it('meio tom para baixo e volta ao original depois de 12', () => {
    expect(transposeChord('C', -1, false)).toBe('B');
    expect(transposeChord('F7M/C', 12)).toBe('F7M/C');
    expect(transposeChord('Bm7(b5)', -2, false)).toBe('Am7(b5)');
  });

  it('não mexe no que não é acorde', () => {
    expect(transposeChord('(', 2)).toBe('(');
    expect(transposeChord('x2', 2)).toBe('x2');
  });
});

describe('tom', () => {
  it('transpõe o nome do tom com a grafia usual', () => {
    expect(formatKey(transposeKey(parseKey('C')!, 2))).toBe('D');
    expect(formatKey(transposeKey(parseKey('C')!, 1))).toBe('Db');
    expect(formatKey(transposeKey(parseKey('C')!, 6))).toBe('F#');
    expect(formatKey(transposeKey(parseKey('Am')!, 1))).toBe('Bbm');
    expect(formatKey(transposeKey(parseKey('Am')!, -1))).toBe('G#m');
  });

  it('sabe quais tons usam bemol (Tonal.js)', () => {
    expect(keyUsesFlats(parseKey('F')!)).toBe(true);
    expect(keyUsesFlats(parseKey('Eb')!)).toBe(true);
    expect(keyUsesFlats(parseKey('D')!)).toBe(false);
    expect(keyUsesFlats(parseKey('Dm')!)).toBe(true);
    expect(keyUsesFlats(parseKey('Em')!)).toBe(false);
  });

  it('detecta o tom provável', () => {
    expect(formatKey(detectKey(parseSheet(EXAMPLE_SONG.texto).chords)!)).toBe('C');
    const bondadeChords = parseSheet(bondade).sections
      .flatMap((s) => s.lines)
      .flatMap((l) => (l.kind === 'chords' ? l.tokens.filter((t) => t.kind === 'chord').map((t) => t.text) : []));
    expect(formatKey(detectKey(bondadeChords)!)).toBe('C');
    expect(formatKey(detectKey(['Am', 'Dm', 'E7', 'Am'])!)).toBe('Am');
    expect(formatKey(detectKey(['G', 'D7', 'C', 'G'])!)).toBe('G');
  });
});
