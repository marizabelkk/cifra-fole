import { describe, expect, it } from 'vitest';
import { parseChord } from './chords';
import {
  alternarCasa,
  alternarSoltaOuAbafada,
  correctedShape,
  definirPestana,
  fretsToText,
  guitarShape,
  guitarShapeFor,
  moverCasaInicial,
  nomeDaCorda,
  normalizeGuitarCorrection,
  pestanaPadrao,
  shapeMatches,
  shapeQuality,
  shapeToCorrection,
  type GuitarCorrection,
} from './guitar';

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

describe('correção do violão', () => {
  // Am7 na pestana da 5ª casa (formato de Mi): 5 7 5 5 5 5.
  const AM7_PESTANA: GuitarCorrection = {
    cordas: [5, 7, 5, 5, 5, 5],
    casaInicial: 5,
    pestana: { casa: 5, daCorda: 0, ateCorda: 5 },
  };

  it('a forma corrigida substitui a automática', () => {
    const am7 = parseChord('Am7')!;
    expect(fretsToText(guitarShapeFor(am7)!.frets)).toBe('x 0 2 0 1 0');
    const sh = guitarShapeFor(am7, AM7_PESTANA)!;
    expect(fretsToText(sh.frets)).toBe('5 7 5 5 5 5');
    expect(sh.baseFret).toBe(5);
    expect(sh.barre).toEqual({ fret: 5, from: 0, to: 5 });
  });

  it('-1 é não tocar, 0 é solta', () => {
    const sh = correctedShape({ cordas: [-1, 0, 2, 2, 1, 0], casaInicial: 1, pestana: null });
    expect(fretsToText(sh.frets)).toBe('x 0 2 2 1 0');
  });

  it('partir da forma da tela e voltar a ela não muda nada', () => {
    for (const s of ['C', 'F', 'Bm', 'F7M/C', 'G6']) {
      const auto = guitarShape(parseChord(s)!)!;
      const ida = shapeToCorrection(auto);
      expect(fretsToText(correctedShape(ida).frets)).toBe(fretsToText(auto.frets));
    }
    expect(shapeToCorrection(guitarShape(parseChord('F')!))).toEqual({
      cordas: [1, 3, 3, 2, 1, 1],
      casaInicial: 1,
      pestana: { casa: 1, daCorda: 0, ateCorda: 5 },
    });
  });

  it('sem forma automática, começa com as cordas soltas', () => {
    expect(shapeToCorrection(null)).toEqual({ cordas: [0, 0, 0, 0, 0, 0], casaInicial: 1, pestana: null });
  });

  it('tocar numa casa põe o dedo (um por corda); tocar de novo tira (corda solta)', () => {
    let c = shapeToCorrection(null);
    c = alternarCasa(c, 1, 3); // 5ª corda, casa 3
    expect(c.cordas).toEqual([0, 3, 0, 0, 0, 0]);
    c = alternarCasa(c, 1, 2); // mesma corda, outra casa: o dedo muda de lugar
    expect(c.cordas).toEqual([0, 2, 0, 0, 0, 0]);
    c = alternarCasa(c, 1, 2);
    expect(c.cordas).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('acima do braço alterna entre solta e não tocar; com dedo, vira solta', () => {
    let c: GuitarCorrection = { cordas: [3, 0, 0, 0, 0, 0], casaInicial: 1, pestana: null };
    c = alternarSoltaOuAbafada(c, 1);
    expect(c.cordas[1]).toBe(-1);
    c = alternarSoltaOuAbafada(c, 1);
    expect(c.cordas[1]).toBe(0);
    c = alternarSoltaOuAbafada(c, 0);
    expect(c.cordas[0]).toBe(0);
  });

  it('casa inicial vai de 1 a 12 e tira os dedos que saem do desenho', () => {
    let c: GuitarCorrection = { cordas: [-1, 3, 2, 0, 1, 0], casaInicial: 1, pestana: null };
    c = moverCasaInicial(c, -1);
    expect(c.casaInicial).toBe(1);
    c = moverCasaInicial(c, 2); // casas 3 a 7: o dedo da casa 3 fica; os das casas 1 e 2 saem
    expect(c.casaInicial).toBe(3);
    expect(c.cordas).toEqual([-1, 3, 0, 0, 0, 0]);
    expect(moverCasaInicial({ ...c, casaInicial: 12 }, 5).casaInicial).toBe(12);
  });

  it('pestana: cordas debaixo dela não ficam soltas; "não tocar" continua valendo', () => {
    const c = definirPestana({ cordas: [0, -1, 0, 4, 0, 0], casaInicial: 2, pestana: null }, {
      casa: 2,
      daCorda: 0,
      ateCorda: 5,
    });
    expect(c.cordas).toEqual([2, -1, 2, 4, 2, 2]);
    expect(c.pestana).toEqual({ casa: 2, daCorda: 0, ateCorda: 5 });
  });

  it('pestana fora do desenho, invertida ou de uma corda só', () => {
    const base: GuitarCorrection = { cordas: [0, 0, 0, 0, 0, 0], casaInicial: 1, pestana: null };
    expect(definirPestana(base, { casa: 9, daCorda: 0, ateCorda: 5 }).pestana).toBeNull();
    expect(definirPestana(base, { casa: 1, daCorda: 3, ateCorda: 3 }).pestana).toBeNull();
    expect(definirPestana(base, { casa: 1, daCorda: 5, ateCorda: 1 }).pestana).toEqual({
      casa: 1,
      daCorda: 1,
      ateCorda: 5,
    });
  });

  it('soltar uma corda da ponta da pestana encolhe a pestana', () => {
    const c = alternarSoltaOuAbafada(AM7_PESTANA, 5);
    expect(c.pestana).toEqual({ casa: 5, daCorda: 0, ateCorda: 4 });
    expect(c.cordas[5]).toBe(0);
  });

  it('pestana sugerida: casa inicial, da corda mais grave tocada até a 1ª', () => {
    expect(pestanaPadrao({ cordas: [-1, 3, 5, 5, 5, 3], casaInicial: 3, pestana: null })).toEqual({
      casa: 3,
      daCorda: 1,
      ateCorda: 5,
    });
  });

  it('dado estragado vira algo seguro', () => {
    const c = normalizeGuitarCorrection({ cordas: [Number.NaN, 30, 2] as number[], casaInicial: 99, pestana: null });
    expect(c.casaInicial).toBe(12);
    expect(c.cordas).toEqual([-1, 0, 0, -1, -1, -1]);
  });

  it('nome das cordas para leitores de tela', () => {
    expect(nomeDaCorda(0)).toBe('6ª corda (Mi grave)');
    expect(nomeDaCorda(5)).toBe('1ª corda (Mi agudo)');
  });
});
