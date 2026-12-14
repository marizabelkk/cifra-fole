import { describe, expect, it } from 'vitest';
import {
  acordesDaMusica,
  aprendaPrimeiro,
  estaSabido,
  filtrarAcordes,
  grupoEnarmonico,
  juntarAcordes,
  type MusicaComCifra,
} from './meusAcordes';

let n = 0;
function musica(titulo: string, linhasDeAcordes: string[], tom = 'C', transposicao = 0): MusicaComCifra {
  const texto = linhasDeAcordes.map((l) => `${l}\nUma linha de letra cantada aqui`).join('\n');
  return { id: `m${++n}`, titulo, tom, texto, transposicao };
}

const nomes = (lista: { nomes: string[] }[]) => lista.map((a) => a.nomes.join(' / '));

describe('acordesDaMusica', () => {
  it('lista cada acorde uma vez, mesmo repetido na cifra', () => {
    const m = musica('A', ['C   G   Am   F', 'C   G   F7M/C   C']);
    expect(acordesDaMusica(m)).toEqual(['C', 'G', 'Am', 'F', 'F7M/C']);
  });

  it('usa o tom salvo: transposição +2 conta o acorde transposto', () => {
    const m = musica('A', ['C   F7M/C   G/B'], 'C', 2);
    expect(acordesDaMusica(m)).toEqual(['D', 'G7M/D', 'A/C#']);
  });

  it('grafia segue o tom de destino (Dó +1 = Ré♭, com bemóis)', () => {
    const m = musica('A', ['C   F   G'], 'C', 1);
    expect(acordesDaMusica(m)).toEqual(['Db', 'Gb', 'Ab']);
  });

  it('transposição de 12 semitons volta ao tom original', () => {
    const m = musica('A', ['C   Am'], 'C', 12);
    expect(acordesDaMusica(m)).toEqual(['C', 'Am']);
  });
});

describe('juntarAcordes', () => {
  it('junta os acordes de todas as músicas sem repetir e conta as músicas de cada um', () => {
    const a = musica('Asa', ['D7   G   D7   G']);
    const b = musica('Xote', ['D7   Dm   F']);
    const c = musica('Bondade', ['F   Dm']);
    const lista = juntarAcordes([a, b, c]);
    expect(nomes(lista)).toEqual(['D7', 'Dm', 'F', 'G']);
    const d7 = lista.find((x) => x.nomes[0] === 'D7')!;
    expect(d7.musicas).toEqual([
      { id: a.id, titulo: 'Asa' },
      { id: b.id, titulo: 'Xote' },
    ]);
    expect(lista.find((x) => x.nomes[0] === 'G')!.musicas).toHaveLength(1);
  });

  it('F7M/C e F7M são acordes diferentes', () => {
    const lista = juntarAcordes([musica('A', ['F7M   F7M/C'])]);
    expect(nomes(lista)).toEqual(['F7M', 'F7M/C']);
  });

  it('nome normalizado: F♯m e F#m são o mesmo acorde', () => {
    const lista = juntarAcordes([musica('A', ['F♯m'], 'A'), musica('B', ['F#m'], 'A')]);
    expect(lista).toHaveLength(1);
    expect(lista[0].nomes).toEqual(['F#m']);
    expect(lista[0].musicas).toHaveLength(2);
  });

  it('conta o acorde no tom transposto de cada música', () => {
    const original = musica('Original', ['C   G'], 'C', 0);
    const transposta = musica('Transposta', ['C   G'], 'C', 2); // D, A
    const lista = juntarAcordes([original, transposta]);
    expect(nomes(lista)).toEqual(['A', 'C', 'D', 'G']);
    expect(lista.every((x) => x.musicas.length === 1)).toBe(true);
  });

  it('enarmônicos viram um acorde só, somando as músicas dos dois nomes', () => {
    const a = musica('Um', ['A#7   Eb'], 'Eb');
    const b = musica('Dois', ['Bb7   Eb'], 'Eb');
    const c = musica('Três', ['Bb7'], 'Eb');
    const lista = juntarAcordes([a, b, c]);
    const grupo = lista.find((x) => x.nomes.includes('A#7'))!;
    // Bb7 aparece em 2 músicas, A#7 em 1: o mais usado vem primeiro.
    expect(grupo.nomes).toEqual(['Bb7', 'A#7']);
    expect(grupo.musicas.map((m) => m.titulo)).toEqual(['Um', 'Dois', 'Três']);
  });

  it('música com os dois nomes enarmônicos conta uma vez só', () => {
    const lista = juntarAcordes([musica('A', ['C#   Db'], 'E')]);
    expect(lista).toHaveLength(1);
    expect(lista[0].nomes).toEqual(['C#', 'Db']);
    expect(lista[0].musicas).toHaveLength(1);
  });

  it('enarmônico só se o tipo e o baixo forem iguais', () => {
    expect(grupoEnarmonico('A#7')).toBe(grupoEnarmonico('Bb7'));
    expect(grupoEnarmonico('C#m/G#')).toBe(grupoEnarmonico('Dbm/Ab'));
    expect(grupoEnarmonico('A#7')).not.toBe(grupoEnarmonico('Bbm7'));
    expect(grupoEnarmonico('A#/D')).not.toBe(grupoEnarmonico('Bb/F'));
    expect(grupoEnarmonico('A#')).not.toBe(grupoEnarmonico('Bb/D'));
  });

  it('ordena por número de músicas e desempata em ordem alfabética', () => {
    const lista = juntarAcordes([musica('A', ['G   E7   C']), musica('B', ['G   A7'])]);
    expect(nomes(lista)).toEqual(['G', 'A7', 'C', 'E7']);
  });

  it('sem músicas, sem acordes', () => {
    expect(juntarAcordes([])).toEqual([]);
  });
});

describe('filtros e Aprenda primeiro', () => {
  const lista = juntarAcordes([
    musica('A', ['D7   F   Dm   A7   G']),
    musica('B', ['D7   F   Dm   A7']),
    musica('C', ['D7   F   Dm']),
    musica('D', ['D7   F   C']),
    musica('E', ['Bb7'], 'F'),
    musica('F', ['A#7'], 'F#'),
  ]);

  it('Para aprender, Já sei e Todos', () => {
    const sabidos = new Set(['F', 'A7']);
    expect(nomes(filtrarAcordes(lista, sabidos, 'aprender'))).toEqual(['D7', 'Dm', 'A#7 / Bb7', 'C', 'G']);
    expect(nomes(filtrarAcordes(lista, sabidos, 'sei'))).toEqual(['F', 'A7']);
    expect(filtrarAcordes(lista, sabidos, 'todos')).toHaveLength(7);
  });

  it('Já sei marcado em um nome enarmônico vale para o acorde inteiro', () => {
    const grupo = lista.find((a) => a.nomes.includes('Bb7'))!;
    expect(estaSabido(grupo, new Set(['Bb7']))).toBe(true);
    expect(estaSabido(grupo, new Set(['A#7']))).toBe(true);
    expect(nomes(filtrarAcordes(lista, new Set(['A#7']), 'sei'))).toEqual(['A#7 / Bb7']);
  });

  it('Aprenda primeiro: os 3 não marcados que aparecem em mais músicas', () => {
    expect(nomes(aprendaPrimeiro(lista, new Set()))).toEqual(['D7', 'F', 'Dm']);
    expect(nomes(aprendaPrimeiro(lista, new Set(['D7', 'Dm'])))).toEqual(['F', 'A#7 / Bb7', 'A7']);
  });

  it('Aprenda primeiro fica vazio quando tudo já foi marcado', () => {
    const todos = new Set(lista.flatMap((a) => a.nomes));
    expect(aprendaPrimeiro(lista, todos)).toEqual([]);
  });
});
