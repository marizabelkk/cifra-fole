/**
 * Regras da sanfona, uma por teste. Quem toca pode ler esta lista como uma
 * tabela: acorde → o que a mão esquerda aperta → o que vai para a mão direita.
 */
import { describe, expect, it } from 'vitest';
import { parseChord, ptNote } from './chords';
import { accordionFingering, LAYOUTS, type BassCount, type Row } from './accordion';

interface Expected {
  baixo: string;
  botao: string | null; // "Fá maior", "Ré com sétima"... ou null
  maoDireita: string[];
  texto?: string;
}

function play(symbol: string, basses: BassCount = 80) {
  const f = accordionFingering(parseChord(symbol)!, basses);
  return {
    f,
    baixo: f.bass ? ptNote(f.bass.columnNote) : '',
    botao: f.buttons[0]
      ? `${ptNote(f.buttons[0].columnNote)} ${({ maior: 'maior', menor: 'menor', setima: 'com sétima' } as Record<Row, string>)[f.buttons[0].row]}`
      : null,
    maoDireita: f.rightHand.map(ptNote),
  };
}

function check(symbol: string, exp: Expected, basses: BassCount = 80) {
  const r = play(symbol, basses);
  expect(r.baixo).toBe(exp.baixo);
  expect(r.botao).toBe(exp.botao);
  expect(r.maoDireita).toEqual(exp.maoDireita);
  if (exp.texto) expect(r.f.description).toBe(exp.texto);
  expect(r.f.warnings).toEqual([]);
}

describe('teclado', () => {
  it('80 baixos: 16 colunas × 5 fileiras, sem diminutos', () => {
    const l = LAYOUTS[80];
    expect(l.columns).toHaveLength(16);
    expect(l.rows).toEqual(['contrabaixo', 'baixo', 'maior', 'menor', 'setima']);
    expect(l.columns.length * l.rows.length).toBe(80);
  });

  it('colunas em ciclo de quintas, com Si♭ Fá Dó Sol Ré Lá Mi no meio', () => {
    const l = LAYOUTS[80];
    const c = l.columns.indexOf('C');
    expect(l.columns.slice(c - 2, c + 5)).toEqual(['Bb', 'F', 'C', 'G', 'D', 'A', 'E']);
  });

  it('a sanfona de 80 baixos tem as 12 notas no baixo', () => {
    for (const n of ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B']) {
      expect(play(n).f.bass).not.toBeNull();
    }
  });
});

describe('regras básicas', () => {
  it('Maior (C): baixo + botão maior', () =>
    check('C', { baixo: 'Dó', botao: 'Dó maior', maoDireita: [], texto: 'Baixo Dó + botão Dó maior' }));

  it('Menor (Am): baixo + botão menor', () =>
    check('Am', { baixo: 'Lá', botao: 'Lá menor', maoDireita: [] }));

  it('Sétima (G7): baixo + botão de sétima', () =>
    check('G7', { baixo: 'Sol', botao: 'Sol com sétima', maoDireita: [], texto: 'Baixo Sol + botão Sol com sétima' }));
});

describe('regras de combinação (tabela do documento)', () => {
  it('Am7 = baixo Lá + botão Dó maior', () =>
    check('Am7', { baixo: 'Lá', botao: 'Dó maior', maoDireita: [], texto: 'Baixo Lá + botão Dó maior' }));

  it('G6 = baixo Sol + botão Mi menor', () =>
    check('G6', { baixo: 'Sol', botao: 'Mi menor', maoDireita: [], texto: 'Baixo Sol + botão Mi menor' }));

  it('F7M = baixo Fá + botão Lá menor', () =>
    check('F7M', { baixo: 'Fá', botao: 'Lá menor', maoDireita: [], texto: 'Baixo Fá + botão Lá menor' }));

  it('C4 = baixo Dó, sem botão; mão direita Dó, Fá, Sol', () =>
    check('C4', {
      baixo: 'Dó',
      botao: null,
      maoDireita: ['Dó', 'Fá', 'Sol'],
      texto: 'Baixo Dó, sem botão de acorde',
    }));

  it('C9 = baixo Dó + botão Dó maior; mão direita Ré', () =>
    check('C9', { baixo: 'Dó', botao: 'Dó maior', maoDireita: ['Ré'] }));

  it('D7(9) = baixo Ré + botão Ré com sétima; mão direita Mi', () =>
    check('D7(9)', { baixo: 'Ré', botao: 'Ré com sétima', maoDireita: ['Mi'] }));

  it('Am6 = baixo Lá + botão Lá menor; mão direita Fá♯', () =>
    check('Am6', { baixo: 'Lá', botao: 'Lá menor', maoDireita: ['Fá♯'] }));

});

describe('baixo invertido (X/Y): baixo Y + botão do acorde X', () => {
  it('G/B = baixo Si + botão Sol maior (ou contrabaixo Si, na coluna Sol)', () => {
    check('G/B', { baixo: 'Si', botao: 'Sol maior', maoDireita: [], texto: 'Baixo Si + botão Sol maior' });
    const { f } = play('G/B');
    expect(f.altBass?.row).toBe('contrabaixo');
    expect(ptNote(f.altBass!.columnNote)).toBe('Sol');
    expect(f.altDescription).toBe('Ou contrabaixo Si, na coluna Sol');
  });

  it('C/E = baixo Mi + botão Dó maior (ou contrabaixo Mi, na coluna Dó)', () => {
    check('C/E', { baixo: 'Mi', botao: 'Dó maior', maoDireita: [] });
    expect(play('C/E').f.altDescription).toBe('Ou contrabaixo Mi, na coluna Dó');
  });

  it('F7M/C = baixo Dó + botão Fá maior; mão direita Mi', () =>
    check('F7M/C', { baixo: 'Dó', botao: 'Fá maior', maoDireita: ['Mi'], texto: 'Baixo Dó + botão Fá maior' }));

  it('F7M/C: alternativa contrabaixo Dó, na coluna Lá♭', () =>
    expect(play('F7M/C').f.altDescription).toBe('Ou contrabaixo Dó, na coluna Lá♭'));

  it('Am7/G = baixo Sol + botão Lá menor (o Sol do baixo completa o acorde)', () =>
    check('Am7/G', { baixo: 'Sol', botao: 'Lá menor', maoDireita: [] }));

  it('D/F# = baixo Fá♯ + botão Ré maior', () =>
    check('D/F#', { baixo: 'Fá♯', botao: 'Ré maior', maoDireita: [] }));
});

describe('diminutos', () => {
  it('80 baixos: Cdim = baixo Dó + botão Ré com sétima; falta o Mi♭ → mão direita', () =>
    check('Cdim', { baixo: 'Dó', botao: 'Ré com sétima', maoDireita: ['Mi♭'] }, 80));

  it('80 baixos: C° funciona igual a Cdim', () =>
    check('C°', { baixo: 'Dó', botao: 'Ré com sétima', maoDireita: ['Mi♭'] }, 80));

});

describe('acordes SEM regra na tabela: só o baixo, tudo na mão direita e um aviso', () => {
  it.each([
    ['Csus2', 'Dó', ['Dó', 'Ré', 'Sol']],
    ['C+', 'Dó', ['Dó', 'Mi', 'Sol♯']],
    ['Bm7(b5)', 'Si', ['Si', 'Ré', 'Fá', 'Lá']],
    ['C7(4)', 'Dó', ['Dó', 'Fá', 'Sol', 'Si♭']],
    ['C5', 'Dó', ['Dó', 'Sol']],
  ])('%s', (symbol, baixo, md) => {
    const r = play(symbol);
    expect(r.baixo).toBe(baixo);
    expect(r.botao).toBeNull();
    expect(r.maoDireita).toEqual(md);
    expect(r.f.warnings).toHaveLength(1);
    expect(r.f.warnings[0]).toMatch(/não tem regra na tabela/);
  });

  it('C4 TEM regra (está na tabela): sem aviso', () => {
    expect(play('C4').f.warnings).toEqual([]);
  });
});

describe('a música de exemplo inteira, em 80 baixos', () => {
  it.each([
    ['C', 'Baixo Dó + botão Dó maior', []],
    ['C4', 'Baixo Dó, sem botão de acorde', ['Dó', 'Fá', 'Sol']],
    ['F7M/C', 'Baixo Dó + botão Fá maior', ['Mi']],
    ['G/B', 'Baixo Si + botão Sol maior', []],
    ['Am7', 'Baixo Lá + botão Dó maior', []],
    ['G6', 'Baixo Sol + botão Mi menor', []],
    ['C/E', 'Baixo Mi + botão Dó maior', []],
    ['C9', 'Baixo Dó + botão Dó maior', ['Ré']],
  ])('%s → %s', (symbol, texto, md) => {
    const r = play(symbol as string);
    expect(r.f.description).toBe(texto);
    expect(r.maoDireita).toEqual(md);
  });
});

describe('depois de transpor', () => {
  it('em D: G7M/D = baixo Ré + botão Sol maior; mão direita Fá♯', () =>
    check('G7M/D', { baixo: 'Ré', botao: 'Sol maior', maoDireita: ['Fá♯'] }));

  it('notas com bemol ficam na coluna certa: Bb7 = baixo Si♭ + botão Si♭ com sétima', () =>
    check('Bb7', { baixo: 'Si♭', botao: 'Si♭ com sétima', maoDireita: [] }));

  it('F#7M usa a coluna de Si♭ menor (enarmônico de Lá♯ menor)', () =>
    check('F#7M', { baixo: 'Fá♯', botao: 'Si♭ menor', maoDireita: [] }));
});
