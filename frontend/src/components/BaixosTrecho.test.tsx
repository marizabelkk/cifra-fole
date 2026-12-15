import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { accordionFingering, pressedButtons, shortDescription, type AccordionCorrection } from '../music/accordion';
import { parseChord } from '../music/chords';
import { BaixosSanfona } from './BaixosSanfona';
import { BaixosTrecho } from './BaixosTrecho';

const digitacao = (simbolo: string, correcao?: AccordionCorrection) =>
  accordionFingering(parseChord(simbolo)!, 80, correcao);

function desenhar(simbolo: string, correcao?: AccordionCorrection) {
  const f = digitacao(simbolo, correcao);
  const { container } = render(<BaixosTrecho basses={80} apertados={pressedButtons(f)} />);
  return {
    container,
    /** Nomes das linhas, de cima para baixo. */
    linhas: [...container.querySelectorAll('.bt-nome')].map((t) => t.textContent),
    acesos: [...container.querySelectorAll('.bx-botao.is-on')].map((b) => b.getAttribute('data-botao')).sort(),
    botoes: container.querySelectorAll('.bx-botao').length,
  };
}

describe('BaixosTrecho', () => {
  it.each([
    ['C', ['Sol', 'Dó', 'Fá'], ['baixo C', 'maior C']],
    ['D7', ['Lá', 'Ré', 'Sol', 'Dó'], ['baixo D', 'setima D']],
    ['G/B', ['Ré', 'Sol', 'Dó'], ['contrabaixo G', 'maior G']],
    ['C/E', ['Sol', 'Dó', 'Fá'], ['contrabaixo C', 'maior C']],
    ['F7M/C', ['Sol', 'Dó', 'Fá', 'Si♭'], ['baixo C', 'maior F']],
    ['G6', ['Si', 'Mi', 'Lá', 'Ré', 'Sol', 'Dó'], ['baixo G', 'menor E']],
  ])('%s: linhas dos botões, mais uma acima e uma abaixo', (simbolo, linhas, acesos) => {
    const d = desenhar(simbolo);
    expect(d.linhas).toEqual(linhas);
    expect(d.acesos).toEqual(acesos);
    expect(d.botoes).toBe(linhas.length * 5);
  });

  it.each([
    ['D', ['Lá', 'Ré', 'Sol', 'Dó']],
    ['A', ['Mi', 'Lá', 'Ré', 'Sol', 'Dó']],
    ['E', ['Si', 'Mi', 'Lá', 'Ré', 'Sol', 'Dó']],
    ['Eb', ['Dó', 'Fá', 'Si♭', 'Mi♭', 'Lá♭']],
  ])('longe do Dó (%s): o trecho vai até a linha do Dó, com o furinho', (simbolo, linhas) => {
    const d = desenhar(simbolo);
    expect(d.linhas).toEqual(linhas);
    expect(d.container.querySelectorAll('[data-botao="baixo C"] .bx-furinho')).toHaveLength(1);
    expect(d.container.querySelectorAll('.bx-furinho')).toHaveLength(1);
  });

  it('na borda da sanfona, não inventa linha', () => {
    const agudo = desenhar('C', { baixos: [{ row: 'baixo', note: 'G#' }], teclas: [] }).linhas;
    expect([agudo[0], agudo.at(-1), agudo.length]).toEqual(['Sol♯', 'Dó', 9]);
    const grave = desenhar('C', { baixos: [{ row: 'baixo', note: 'Cb' }], teclas: [] }).linhas;
    expect([grave[0], grave.at(-1), grave.length]).toEqual(['Dó', 'Dó♭', 8]);
  });

  it('o nome Dó fica destacado, e o furinho aparece também com ele aceso', () => {
    for (const simbolo of ['C', 'E', 'Ab']) {
      const destacados = [...desenhar(simbolo).container.querySelectorAll('.bt-nome.is-do')];
      expect(destacados.map((t) => t.textContent)).toEqual(['Dó']);
    }
    expect(desenhar('C').container.querySelectorAll('.is-on .bx-furinho')).toHaveLength(1);
  });

  it.each([
    ['C', []],
    ['D', []],
    ['A', ['baixo E']],
    ['E', ['baixo E']],
    ['Eb', ['baixo Eb']],
    ['Ab', ['baixo Eb']],
    ['Bb', ['baixo Eb']],
  ])('marcas ✕ do Mi♭ e do Mi quando estão no trecho: %s → %j', (simbolo, marcas) => {
    const xs = [...desenhar(simbolo).container.querySelectorAll('.bx-x')];
    expect(xs.map((x) => x.closest('.bx-botao')!.getAttribute('data-botao'))).toEqual(marcas);
  });

  it('usa a correção de quem toca', () => {
    const d = desenhar('Am7', { baixos: [{ row: 'baixo', note: 'A' }, { row: 'menor', note: 'A' }], teclas: [57] });
    expect(d.acesos).toEqual(['baixo A', 'menor A']);
    expect(d.linhas).toEqual(['Mi', 'Lá', 'Ré', 'Sol', 'Dó']);
  });

  it('mesma orientação do desenho completo: fileiras e notas na mesma ordem', () => {
    const f = digitacao('F7M/C'); // baixo Dó + Fá maior
    const posicoes = (svg: Element) =>
      [...svg.querySelectorAll('.bx-botao.is-on .bx-circulo')].map((c) => [
        Number(c.getAttribute('cx')),
        Number(c.getAttribute('cy')),
      ]);
    const completo = posicoes(render(<BaixosSanfona basses={80} apertados={pressedButtons(f)} />).container);
    const trecho = posicoes(desenhar('F7M/C').container);
    const sentido = ([a, b]: number[][]) => [Math.sign(a[0] - b[0]), Math.sign(a[1] - b[1])];
    // O trecho é desenhado linha a linha e o completo fileira a fileira: ordena por x antes.
    const porX = (p: number[][]) => [...p].sort((a, b) => a[0] - b[0]);
    expect(sentido(porX(trecho))).toEqual(sentido(porX(completo)));
  });

  it('marcas ✕ e furinho nos mesmos botões do desenho completo', () => {
    const { container } = render(<BaixosSanfona basses={80} apertados={[]} />);
    const c = (el: Element) => [Number(el.getAttribute('cx')), Number(el.getAttribute('cy'))];
    const [doX, doY] = c(container.querySelector('.bx-furinho')!);
    // Linhas (de 44 em 44) entre cada marca e o Dó: Mi 4 acima, Mi♭ 3 abaixo, na mesma fileira.
    const marcas = [...container.querySelectorAll('.bx-x')].map((x) => c(x.parentElement!.querySelector('.bx-circulo')!));
    expect(marcas.every(([x]) => x === doX)).toBe(true);
    expect(marcas.map(([, y]) => (doY - y) / 44).sort((a, b) => a - b)).toEqual([-3, 4]);

    const linhaDe = (simbolo: string) => {
      const linhas = desenhar(simbolo).linhas;
      return (nota: string) => linhas.indexOf('Dó') - linhas.indexOf(nota);
    };
    expect(linhaDe('E')('Mi')).toBe(4);
    expect(linhaDe('Eb')('Mi♭')).toBe(-3);
  });

  it('só para ver: nenhum botão clicável; sem botão apertado, não desenha', () => {
    const { container } = desenhar('C');
    expect(container.querySelector('[role="button"], [tabindex]')).toBeNull();
    expect(render(<BaixosTrecho basses={80} apertados={[]} />).container).toBeEmptyDOMElement();
  });
});

describe('texto curto dos baixos', () => {
  it.each([
    ['D7', 'Baixo Ré + Ré7'],
    ['F7M/C', 'Baixo Dó + Fá maior'],
    ['G6', 'Baixo Sol + Mi menor'],
    ['G/B', 'Contrabaixo Si + Sol maior'],
    ['C4', 'Baixo Dó (mão direita faz o acorde)'],
  ])('%s → %s', (simbolo, texto) => expect(shortDescription(digitacao(simbolo))).toBe(texto));

  it('com correção', () => {
    const c: AccordionCorrection = {
      baixos: [{ row: 'contrabaixo', note: 'C' }, { row: 'baixo', note: 'A' }, { row: 'menor', note: 'A' }],
      teclas: [],
    };
    expect(shortDescription(digitacao('Am', c))).toBe('Contrabaixo Mi + baixo Lá + Lá menor');
    expect(shortDescription(digitacao('Am', { baixos: [], teclas: [57] }))).toBe('Só mão direita');
  });
});
