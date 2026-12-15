/**
 * Trecho dos baixos da sanfona: versão pequena de BaixosSanfona, só para ver. Mesma
 * orientação (visão de quem toca) e mesma inclinação das fileiras, mas só com as linhas
 * dos botões apertados, mais uma acima e uma abaixo, e o nome da nota ao lado de cada linha.
 * A linha do Dó, com o furinho, aparece sempre, como referência.
 *
 * Só desenho: os botões e a janela de linhas vêm de accordion.ts (ou de uma correção).
 */
import { columnWindow, LAYOUTS, type BassCount } from '../music/accordion';
import { ptNote } from '../music/chords';
import { drawingRows, FURINHO, nomeLongo, type BotaoBaixo } from './BaixosSanfona';

interface Props {
  basses: BassCount;
  /** Botões a apertar (acesos). */
  apertados: BotaoBaixo[];
}

// Em pixels: o desenho sai em tamanho real, com botões de 18 px.
const R = 9;
const PITCH = 22;
const SHIFT = 5.5; // mesma inclinação do desenho completo (11 em 44)
const PAD = 13;
const NOME = 34; // espaço do nome da nota, à direita
const X = 3; // metade da marca ✕

/** Botões com a marca ✕ na fileira do baixo, como nas telas de referência (docs). */
const MARCADOS = ['Ab', 'E'];

export function BaixosTrecho({ basses, apertados }: Props) {
  const rows = drawingRows(basses);
  const notes = LAYOUTS[basses].columns;
  // Como no desenho completo, a primeira nota de LAYOUTS fica embaixo.
  const linhas = columnWindow(basses, apertados).reverse();
  if (linhas.length === 0) return null;

  const fim = PAD + (rows.length - 1) * PITCH;
  const width = fim + R + NOME;
  const height = PAD * 2 + (linhas.length - 1) * PITCH + (rows.length - 1) * SHIFT;
  const isOn = (row: string, column: number) => apertados.some((b) => b.row === row && b.column === column);

  return (
    <svg
      className="baixos-trecho"
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={`Trecho dos baixos. Apertar: ${apertados.map((b) => nomeLongo(b.row, notes[b.column])).join(', ')}.`}
    >
      {linhas.map((column, i) => (
        <g key={column}>
          {rows.map((row, ri) => {
            const cx = PAD + ri * PITCH;
            const cy = PAD + i * PITCH + ri * SHIFT;
            const on = isOn(row, column);
            return (
              <g key={row} className={'bx-botao' + (on ? ' is-on' : '')} data-botao={`${row} ${notes[column]}`}>
                {on && <circle className="bx-anel" cx={cx} cy={cy} r={R + 2} />}
                <circle className="bx-circulo" cx={cx} cy={cy} r={R} />
                {row === 'baixo' && FURINHO.includes(notes[column]) && (
                  <circle className="bx-furinho" cx={cx} cy={cy} r={3} />
                )}
                {row === 'baixo' && MARCADOS.includes(notes[column]) && (
                  <path
                    className="bx-x"
                    d={`M${cx - X} ${cy - X}L${cx + X} ${cy + X}M${cx + X} ${cy - X}L${cx - X} ${cy + X}`}
                  />
                )}
              </g>
            );
          })}
          <text
            className={
              'bt-nome' +
              (apertados.some((b) => b.column === column) ? ' is-on' : '') +
              (FURINHO.includes(notes[column]) ? ' is-do' : '')
            }
            x={fim + R + 6}
            y={PAD + i * PITCH + (rows.length - 1) * SHIFT + 4}
          >
            {ptNote(notes[column])}
          </text>
        </g>
      ))}
    </svg>
  );
}
