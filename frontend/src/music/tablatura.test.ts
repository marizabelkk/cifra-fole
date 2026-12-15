import { describe, expect, it } from 'vitest';
import { acordesDaMusica, juntarAcordes } from './meusAcordes';
import { isTabLine, labelWithoutTab, parseSheet } from './parser';
import { sanitize } from './sanitize';
import fixture from './__fixtures__/tablatura.txt?raw';

const CORDAS = ['E|--0--|', 'B|--1--|', 'G|--0--|', 'D|--2--|', 'A|--3--|', 'E|-----|'];
const tab = (n: number) => CORDAS.slice(0, n).join('\n');
const blocos = (texto: string) => parseSheet(texto).sections.map((s) => s.tabBlocks);

describe('linha de tablatura', () => {
  it.each([
    'E|------3--3-3/5-----|',
    'e|--3b5~--x--|',
    'B |--1h3p1--|',
    'G---------5---',
    'D|--7\\5--r--|',
    '  A|-----------|',
    'F#|--2--|',
    'E|--(5)--<12>--|',
    'E|--3--| 2x',
  ])('é: %s', (l) => expect(isTabLine(l)).toBe(true));

  it.each([
    'E - eu fui - embora',
    'E -- e ninguém mais -- voltou',
    'E|eu fui embora',
    'A saudade -- que ficou',
    'E eu -----',
    'E',
    'A - D - E',
    '| E | A |',
    '-----------',
    '',
  ])('não é: %s', (l) => expect(isTabLine(l)).toBe(false));

  it('letra que começa com E e tem traços continua como letra', () => {
    const [s] = parseSheet('C\nUma linha\nE - eu fui - embora').sections;
    expect(s.lines.at(-1)).toEqual({ kind: 'lyrics', text: 'E - eu fui - embora' });
  });
});

describe('blocos de tablatura', () => {
  it('4 a 7 linhas formam um bloco; menos de 4, não', () => {
    expect(blocos(tab(3))).toEqual([[]]);
    expect(blocos(tab(4))).toEqual([[{ start: 0, end: 3 }]]);
    expect(blocos(tab(6))).toEqual([[{ start: 0, end: 5 }]]);
  });

  it('inclui os acordes logo acima e a "Parte 1 de 2", em qualquer ordem', () => {
    expect(blocos(`Parte 1 de 2\nG   C\n${tab(4)}`)).toEqual([[{ start: 0, end: 5 }]]);
    expect(blocos(`G   C\nParte 1 de 2\n${tab(4)}`)).toEqual([[{ start: 0, end: 5 }]]);
    expect(blocos(`${tab(4)}\nParte 1 de 2`)).toEqual([[{ start: 0, end: 4 }]]);
  });

  it('partes coladas: cada linha auxiliar fica no bloco certo', () => {
    expect(blocos(`Parte 1 de 2\nG\n${tab(4)}\nParte 2 de 2\nC\n${tab(4)}`)).toEqual([
      [
        { start: 0, end: 5 },
        { start: 6, end: 11 },
      ],
    ]);
  });

  it('acordes com letra, ou separados por linha em branco, não entram', () => {
    expect(blocos(`G   C\nUma letra\n${tab(4)}`)).toEqual([[{ start: 1, end: 4 }]]);
    expect(blocos(`G   C\n\n${tab(4)}`)).toEqual([[{ start: 2, end: 5 }]]);
  });

  it('fixture inteira: blocos, seções "Tab" e texto salvo sem mudança', () => {
    const s = parseSheet(fixture);
    expect(s.sections.map((x) => [x.label, x.isTab, x.tabBlocks.length])).toEqual([
      ['Tab - Intro', true, 2],
      ['Primeira Parte', false, 0],
      ['Solo', false, 1],
      ['Final', false, 0],
    ]);
    expect(s.text).toBe(sanitize(fixture).text);
    expect(s.chords).toEqual(['G', 'D5', 'Am7', 'C', 'F', 'Dm']);
  });
});

describe('título sem o "Tab"', () => {
  const titulo = (t: string, corpo = tab(4)) => labelWithoutTab(parseSheet(`[${t}]\n${corpo}`).sections[0]);
  it.each([
    ['Tab - Intro', 'Intro'],
    ['Solo (Tab)', 'Solo'],
    ['TAB Solo 2', 'Solo 2'],
    ['Tablatura: Final', 'Final'],
    ['Tab', null],
    ['Tabuleiro', 'Tabuleiro'],
    ['Intro', 'Intro'],
  ])('[%s] → %s', (t, esperado) => expect(titulo(t)).toBe(esperado));

  it('seção que também tem letra fica com o título como escrito', () => {
    expect(titulo('Tab - Intro', `${tab(4)}\n\nC\nUma letra`)).toBe('Tab - Intro');
  });
});

it('aba Acordes: acordes sobre tablatura continuam contando', () => {
  const song = { id: '1', titulo: 'Teste', tom: 'C', texto: fixture };
  expect(acordesDaMusica(song)).toEqual(expect.arrayContaining(['G', 'D5', 'Am7']));
  expect(juntarAcordes([song]).map((a) => a.nomes[0]).sort()).toEqual(['Am7', 'C', 'D5', 'Dm', 'F', 'G']);
});
