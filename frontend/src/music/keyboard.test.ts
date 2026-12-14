import { describe, expect, it } from 'vitest';
import { fitToRange, isBlackKey, RIGHT_HAND_RANGE, rootMidi, voiceRootPosition } from './keyboard';
import { rightHandKeys, type BassCount } from './accordion';
import { parseChord, ptNote } from './chords';

const midiName = (m: number) =>
  ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'][m % 12] + (Math.floor(m / 12) - 1);

function keys(symbol: string, basses: BassCount = 80) {
  const chord = parseChord(symbol);
  if (!chord) throw new Error(symbol);
  return rightHandKeys(chord, basses);
}
const names = (symbol: string) => keys(symbol).map((k) => ptNote(k.note));
const octaves = (symbol: string) => keys(symbol).map((k) => midiName(k.midi));
const extras = (symbol: string) => keys(symbol).filter((k) => k.extra).map((k) => ptNote(k.note));

describe('teclado de referência: Dó3 a Mi5', () => {
  it('29 teclas, 17 brancas', () => {
    const { low, high } = RIGHT_HAND_RANGE;
    expect(midiName(low)).toBe('C3');
    expect(midiName(high)).toBe('E5');
    expect(high - low + 1).toBe(29);
    let brancas = 0;
    for (let m = low; m <= high; m++) if (!isBlackKey(m)) brancas++;
    expect(brancas).toBe(17);
  });

  it('fitToRange: nada fora de Dó3–Mi5', () => {
    expect(fitToRange([{ midi: 48 }, { midi: 93 }]).map((k) => midiName(k.midi))).toEqual(['C3', 'A4']);
  });
});

describe('posição (exemplos de quem toca)', () => {
  it('Dm = Ré3 Fá3 Lá3', () => expect(octaves('Dm')).toEqual(['D3', 'F3', 'A3']));
  it('C = Dó3 Mi3 Sol3', () => expect(octaves('C')).toEqual(['C3', 'E3', 'G3']));
  it('G = Sol3 Si3 Ré4', () => expect(octaves('G')).toEqual(['G3', 'B3', 'D4']));
  it('F = Fá3 Lá3 Dó4', () => expect(octaves('F')).toEqual(['F3', 'A3', 'C4']));
  it('Am7 = Lá3 Dó4 Mi4 Sol4', () => expect(octaves('Am7')).toEqual(['A3', 'C4', 'E4', 'G4']));
  it('G6 = Sol3 Si3 Ré4 Mi4', () => expect(octaves('G6')).toEqual(['G3', 'B3', 'D4', 'E4']));
});

describe('tônica na oitava 3 (Dó3 a Si3)', () => {
  it.each([
    ['G', 'G3'],
    ['Bb', 'A#3'],
    ['B', 'B3'],
    ['C', 'C3'],
    ['Eb', 'D#3'],
    ['E', 'E3'],
    ['F', 'F3'],
    ['F#', 'F#3'],
  ])('%s começa em %s', (symbol, first) => {
    expect(midiName(keys(symbol)[0].midi)).toBe(first);
  });

  it('sem barra, a primeira tecla é sempre a tônica', () => {
    for (const s of ['C', 'D', 'E7', 'Bbm7', 'F#m', 'A7']) {
      const chord = parseChord(s)!;
      expect(keys(s)[0].note).toBe(chord.root);
    }
  });

  it('rootMidi: tônica na oitava 3', () => {
    expect(rootMidi('G')).toBe(55);
    expect(rootMidi('F#')).toBe(54);
  });
});

describe('acorde com barra, Y no acorde: inversão a partir de Y', () => {
  it('G/B = Si3 Ré4 Sol4', () => expect(octaves('G/B')).toEqual(['B3', 'D4', 'G4']));
  it('C/E = Mi3 Sol3 Dó4', () => expect(octaves('C/E')).toEqual(['E3', 'G3', 'C4']));
  it('F7M/C = Dó3 Mi3 Fá3 Lá3', () => expect(octaves('F7M/C')).toEqual(['C3', 'E3', 'F3', 'A3']));
  it('Am7/G = Sol3 Lá3 Dó4 Mi4', () => expect(octaves('Am7/G')).toEqual(['G3', 'A3', 'C4', 'E4']));

  it('a nota de baixo fica entre Dó3 e Si3', () => {
    for (const s of ['G/B', 'C/E', 'F7M/C', 'D/F#', 'Am/C', 'E7/G#', 'Bb/F']) {
      const chord = parseChord(s)!;
      const first = keys(s)[0];
      expect(first.note).toBe(chord.bass);
      expect(first.midi).toBeGreaterThanOrEqual(48);
      expect(first.midi).toBeLessThanOrEqual(59);
    }
  });
});

describe('acorde com barra, Y fora do acorde: Y embaixo e X em posição fundamental', () => {
  it('D/C = Dó3 Ré3 Fá♯3 Lá3', () => {
    expect(octaves('D/C')).toEqual(['C3', 'D3', 'F#3', 'A3']);
    expect(names('D/C')).toEqual(['Dó', 'Ré', 'Fá♯', 'Lá']);
  });

  it('C/D = Ré3 Dó4 Mi4 Sol4', () => {
    expect(octaves('C/D')).toEqual(['D3', 'C4', 'E4', 'G4']);
  });

  it('C/Bb = Si♭3 Dó4 Mi4 Sol4', () => {
    expect(octaves('C/Bb')).toEqual(['A#3', 'C4', 'E4', 'G4']);
    expect(names('C/Bb')).toEqual(['Si♭', 'Dó', 'Mi', 'Sol']);
  });
});

describe('9ª em cima do acorde', () => {
  it('C9 = Dó3 Mi3 Sol3 Ré4, com Ré extra', () => {
    expect(octaves('C9')).toEqual(['C3', 'E3', 'G3', 'D4']);
    expect(extras('C9')).toEqual(['Ré']);
  });

  it('E7 = Mi3 Sol♯3 Si3 Ré4', () => {
    expect(octaves('E7')).toEqual(['E3', 'G#3', 'B3', 'D4']);
  });

  it('acordes comuns cabem na janela de referência (Dó3–Mi5)', () => {
    for (const s of ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'Am7', 'E7', 'D7', 'C9', 'G6', 'F7M', 'Bm7', 'Eb']) {
      for (const k of keys(s)) {
        expect(k.midi).toBeGreaterThanOrEqual(RIGHT_HAND_RANGE.low);
        expect(k.midi).toBeLessThanOrEqual(RIGHT_HAND_RANGE.high);
      }
    }
  });

  it('nenhum acorde sai da janela de referência', () => {
    for (const s of ['F#13', 'F9', 'Gb7(9)/E', 'F#m7(11)', 'C/D', 'B7(13)']) {
      const chord = parseChord(s);
      if (!chord) continue;
      for (const k of rightHandKeys(chord)) {
        expect(k.midi).toBeGreaterThanOrEqual(RIGHT_HAND_RANGE.low);
        expect(k.midi).toBeLessThanOrEqual(RIGHT_HAND_RANGE.high);
      }
    }
  });
});

describe('notas por acorde', () => {
  it('G/B: notas de Sol maior, começando no Si', () => {
    expect(names('G/B')).toEqual(['Si', 'Ré', 'Sol']);
  });

  it('D: Ré3 Fá♯3 Lá3, com o nome em português', () => {
    expect(names('D')).toEqual(['Ré', 'Fá♯', 'Lá']);
    expect(octaves('D')).toEqual(['D3', 'F#3', 'A3']);
  });

  it('Bb: grafia com bemol', () => {
    expect(names('Bb')).toEqual(['Si♭', 'Ré', 'Fá']);
  });

  it('F7M/C: Mi é a nota extra (só a mão direita)', () => {
    expect(extras('F7M/C')).toEqual(['Mi']);
    expect(extras('C')).toEqual([]);
  });

  it('C4 (sem botão): todas as notas são extras', () => {
    expect(names('C4')).toEqual(['Dó', 'Fá', 'Sol']);
    expect(extras('C4')).toEqual(['Dó', 'Fá', 'Sol']);
  });

  it('acorde sem regra (Bm7(b5)): mostra as notas, todas extras', () => {
    expect(names('Bm7(b5)')).toEqual(['Si', 'Ré', 'Fá', 'Lá']);
    expect(keys('Bm7(b5)').every((k) => k.extra)).toBe(true);
  });

  it('voiceRootPosition ignora nota repetida', () => {
    expect(voiceRootPosition('C', ['1P', '3M', '5P', '8P'])).toHaveLength(3);
  });

  it('teclas pretas', () => {
    expect(isBlackKey(61)).toBe(true);
    expect(isBlackKey(60)).toBe(false);
  });
});

describe('correção dentro da janela de referência', () => {
  it('mantém as notas que já cabem na janela de referência', () => {
    const correcao = { baixos: [{ row: 'baixo' as const, note: 'C' }], teclas: [48, 52, 55, 60] };
    const k = rightHandKeys(parseChord('C')!, 80, correcao);
    expect(k.map((x) => midiName(x.midi))).toEqual(['C3', 'E3', 'G3', 'C4']);
  });
});
