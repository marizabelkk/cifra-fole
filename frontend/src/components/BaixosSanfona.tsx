/**
 * Baixos da sanfona (mão esquerda) na visão de quem toca: uma linha por nota,
 * de baixo para cima na ordem de LAYOUTS (accordion.ts), e 5 botões por nota
 * em diagonal. Da esquerda para o lado do fole: sétima, menor, maior, baixo,
 * contrabaixo. Cada fileira fica um pouco mais baixa que a da direita.
 *
 * Só desenho: QUAIS botões apertar vem de accordion.ts (ou de uma correção).
 * Sempre mostra todas as notas; no celular a área rola na vertical.
 */
import { useLayoutEffect, useRef } from 'react';
import { Note } from 'tonal';
import { COUNTERBASS_INTERVAL, LAYOUTS, ROW_LABEL, type BassCount, type Row } from '../music/accordion';
import { ptNote } from '../music/chords';

export interface BotaoBaixo {
  row: Row;
  column: number;
}

interface Props {
  basses: BassCount;
  /** Botões a apertar (acesos). */
  apertados: BotaoBaixo[];
  /** Alternativa (baixo ou contrabaixo), com borda tracejada. */
  alternativo?: BotaoBaixo | null;
  /** Modo de correção: tocar num botão liga/desliga. */
  onToggle?: (b: BotaoBaixo) => void;
}

const PITCH = 44; // distância entre botões (unidades do SVG)
const R = 18; // raio do botão (36 de diâmetro)
const SHIFT = 11; // quanto cada fileira sobe em relação à da esquerda
const PAD = 26;

/** Fileiras da esquerda para o lado do fole. */
export function drawingRows(basses: BassCount): Row[] {
  return [...LAYOUTS[basses].rows].reverse();
}

const ROW_SHORT: Record<Row, string> = {
  setima: '7ª',
  menor: 'menor',
  maior: 'maior',
  baixo: 'baixo',
  contrabaixo: 'contrabaixo',
};

/** Nome curto dentro do botão: "Dó", "Fá M", "Mi m", "Sol7". */
export function nomeCurto(row: Row, columnNote: string): string {
  const n = (note: string) => ptNote(note);
  switch (row) {
    case 'contrabaixo':
      return n(Note.transpose(columnNote, COUNTERBASS_INTERVAL));
    case 'baixo':
      return n(columnNote);
    case 'maior':
      return `${n(columnNote)} M`;
    case 'menor':
      return `${n(columnNote)} m`;
    case 'setima':
      return `${n(columnNote)}7`;
  }
  return n(columnNote);
}

/** Nome por extenso, para leitores de tela: "Baixo Dó", "Maior Fá". */
export function nomeLongo(row: Row, columnNote: string): string {
  const note = row === 'contrabaixo' ? Note.transpose(columnNote, COUNTERBASS_INTERVAL) : columnNote;
  return `${ROW_LABEL[row]} ${ptNote(note)}`;
}

/** Botões marcados na fileira do baixo, por modelo. */
export const FURINHO = ['C'];
/** Com a marca ✕, conferidos na sanfona dele. Única lista: vale também para BaixosTrecho. */
export const MARCADOS = ['Eb', 'E']; // de cima para baixo: Mi na 5ª, Dó na 9ª, Mi♭ na 12ª

export function BaixosSanfona({ basses, apertados, alternativo = null, onToggle }: Props) {
  const layout = LAYOUTS[basses];
  const rows = drawingRows(basses);
  const notes = layout.columns;
  // Visão de quem toca: a primeira nota de LAYOUTS fica embaixo.
  const linha = (column: number) => notes.length - 1 - column;
  const marcadosTexto = MARCADOS.map(ptNote).join(' e ');
  const width = PAD * 2 + (rows.length - 1) * PITCH;
  const height = PAD * 2 + (notes.length - 1) * PITCH + (rows.length - 1) * SHIFT;
  const areaRef = useRef<HTMLDivElement>(null);

  const isOn = (row: Row, column: number) => apertados.some((b) => b.row === row && b.column === column);
  const isAlt = (row: Row, column: number) => alternativo?.row === row && alternativo.column === column;

  // Celular: a área rola; deixa os botões apertados no meio da área.
  const chave = apertados.map((b) => `${b.row}${b.column}`).join(',');
  useLayoutEffect(() => {
    const area = areaRef.current;
    if (!area || area.scrollHeight <= area.clientHeight || apertados.length === 0) return;
    const ys = apertados.map((b) => linha(b.column));
    const meio = (Math.min(...ys) + Math.max(...ys)) / 2;
    const frac = (PAD + meio * PITCH) / height;
    area.scrollTop = Math.max(0, frac * area.scrollHeight - area.clientHeight / 2);
  }, [chave, height]);

  const apertarTexto = apertados.map((b) => nomeLongo(b.row, notes[b.column])).join(', ');

  const botao = (row: Row, rowIndex: number, column: number) => {
    const cx = PAD + rowIndex * PITCH;
    // Na perspectiva de quem toca, as fileiras descem em direção à direita.
    const cy = PAD + linha(column) * PITCH + rowIndex * SHIFT;
    const on = isOn(row, column);
    const alt = !on && isAlt(row, column);
    const note = notes[column];
    const label = nomeCurto(row, note);
    const conteudo = (
      <>
        {on && <circle className="bx-anel" cx={cx} cy={cy} r={R + 3.5} />}
        <circle className="bx-circulo" cx={cx} cy={cy} r={R} />
        {on || alt ? (
          <text className="bx-texto" x={cx} y={cy + 4} textAnchor="middle" style={{ fontSize: label.length > 4 ? 9.5 : 11 }}>
            {label}
          </text>
        ) : row === 'baixo' && FURINHO.includes(note) ? (
          <circle className="bx-furinho" cx={cx} cy={cy} r={5} />
        ) : row === 'baixo' && MARCADOS.includes(note) ? (
          <path className="bx-x" d={`M${cx - 5} ${cy - 5}L${cx + 5} ${cy + 5}M${cx + 5} ${cy - 5}L${cx - 5} ${cy + 5}`} />
        ) : null}
      </>
    );
    const cls = 'bx-botao' + (on ? ' is-on' : '') + (alt ? ' is-alt' : '');
    if (onToggle) {
      return (
        <g
          key={`${row}-${column}`}
          className={cls + ' is-editavel'}
          role="button"
          tabIndex={0}
          aria-pressed={on}
          aria-label={nomeLongo(row, note)}
          onClick={() => onToggle({ row, column })}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onToggle({ row, column });
            }
          }}
        >
          {conteudo}
        </g>
      );
    }
    return (
      <g key={`${row}-${column}`} className={cls}>
        {conteudo}
      </g>
    );
  };

  return (
    <div className={'baixos' + (onToggle ? ' is-editando' : '')}>
      <div className="baixos-area" ref={areaRef}>
        <svg
          className="baixos-svg"
          viewBox={`0 0 ${width} ${height}`}
          role={onToggle ? 'group' : 'img'}
          aria-label={
            onToggle
              ? `Baixos da sanfona, ${basses} baixos: toque para marcar`
              : `Baixos da sanfona, ${basses} baixos. Apertar: ${apertarTexto || 'nenhum botão'}.`
          }
        >
          {rows.map((row, ri) => notes.map((_, column) => botao(row, ri, column)))}
        </svg>
      </div>
      <ul className="baixos-legenda">
        <li>
          <span className="bx-leg bx-leg-on" aria-hidden="true" /> Aperte
        </li>
        {alternativo && (
          <li>
            <span className="bx-leg bx-leg-alt" aria-hidden="true" /> Alternativa
          </li>
        )}
        <li>
          <span className="bx-leg bx-leg-furinho" aria-hidden="true" /> Dó, botão com furinho
        </li>
        <li>
          <span className="bx-leg bx-leg-x" aria-hidden="true" /> {marcadosTexto}, botões marcados
        </li>
        <li className="baixos-ordem">
          Fileiras, da esquerda para o lado do fole:{' '}
          <strong>{rows.map((r) => ROW_SHORT[r]).join(' · ')}</strong>
        </li>
      </ul>
    </div>
  );
}
