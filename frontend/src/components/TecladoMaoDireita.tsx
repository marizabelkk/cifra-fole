/**
 * Teclado de referência da mão direita (Dó3 a Mi5) com as notas do acorde destacadas. Mostra o ACORDE
 * (acompanhamento), não a melodia.
 * As notas que só a mão direita toca (extras de accordion.ts) ganham um marcador.
 * No modo de correção, cada tecla vira um botão que liga e desliga.
 */
import { ptNote } from '../music/chords';
import { isBlackKey, MIDDLE_C, RIGHT_HAND_RANGE } from '../music/keyboard';
import type { RightHandKey } from '../music/accordion';

// Proporções do teclado da referência de design (docs, tela da música): teclas brancas
// separadas por uma fresta, topo reto e cantos de baixo arredondados; pretas mais finas.
const WHITE_W = 25;
const WHITE_H = 100;
const WHITE_GAP = 2;
const BLACK_W = 14;
const BLACK_H = 62;
const RADIUS = 3;
const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

interface KeyGeom {
  midi: number;
  black: boolean;
  x: number;
}

function layout(high: number): KeyGeom[] {
  const keys: KeyGeom[] = [];
  let white = 0;
  for (let midi = RIGHT_HAND_RANGE.low; midi <= high; midi++) {
    if (isBlackKey(midi)) keys.push({ midi, black: true, x: white * WHITE_W - BLACK_W / 2 });
    else keys.push({ midi, black: false, x: white++ * WHITE_W });
  }
  return keys;
}

/** Retângulo com topo reto e só os cantos de baixo arredondados (a tecla sai de dentro do teclado). */
function keyPath(x: number, w: number, h: number, r: number): string {
  const y = 0.5;
  return `M${x} ${y}H${x + w}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}Z`;
}

/** Nome em português de uma tecla sem acorde (ex.: no modo de correção). */
export function midiPtName(midi: number): string {
  return ptNote(SHARP_NAMES[((midi % 12) + 12) % 12]);
}

interface Props {
  keys: RightHandKey[];
  /** Modo de correção: tocar numa tecla liga/desliga. */
  onToggle?: (midi: number) => void;
}

export function TecladoMaoDireita({ keys, onToggle }: Props) {
  const byMidi = new Map(keys.map((k) => [k.midi, k]));
  // Mostra sempre as 29 teclas da referência: 17 brancas e 12 pretas, de Dó3 a Mi5.
  const all = layout(RIGHT_HAND_RANGE.high);
  const width = all.filter((k) => !k.black).length * WHITE_W;
  const label = `Teclado: ${keys.map((k) => ptNote(k.note)).join(', ') || 'nenhuma tecla'}`;

  const draw = (k: KeyGeom) => {
    const on = byMidi.get(k.midi);
    const w = k.black ? BLACK_W : WHITE_W;
    const h = k.black ? BLACK_H : WHITE_H;
    const cx = k.x + w / 2;
    const nome = on ? ptNote(on.note) : midiPtName(k.midi);
    const rect = (
      <path
        d={k.black ? keyPath(k.x, w, h, RADIUS - 1) : keyPath(k.x + WHITE_GAP / 2, w - WHITE_GAP, h, RADIUS)}
        className={'tk-tecla ' + (k.black ? 'tk-preta' : 'tk-branca') + (on ? ' is-on' : '')}
      />
    );
    // Nome na vertical, de baixo para cima, perto da ponta da tecla (como na referência).
    const nomeY = k.black ? BLACK_H - 6 : WHITE_H - 6;
    const marks = on && (
      <>
        <text
          className={'tk-nome' + (k.black ? ' tk-nome-preta' : '')}
          x={cx}
          y={nomeY}
          transform={`rotate(-90 ${cx} ${nomeY})`}
          dominantBaseline="middle"
        >
          {nome}
        </text>
        {on.extra && <circle className="tk-extra" cx={cx} cy={k.black ? 8 : BLACK_H + 6} r={3} />}
      </>
    );
    if (onToggle) {
      return (
        <g
          key={k.midi}
          role="button"
          tabIndex={0}
          className="tk-editavel"
          aria-pressed={Boolean(on)}
          aria-label={`Tecla ${nome} ${Math.floor(k.midi / 12) - 1}`}
          onClick={() => onToggle(k.midi)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onToggle(k.midi);
            }
          }}
        >
          {rect}
          {marks}
        </g>
      );
    }
    return (
      <g key={k.midi}>
        {rect}
        {marks}
      </g>
    );
  };

  return (
    <svg
      className={'teclado' + (onToggle ? ' is-editando' : '')}
      viewBox={`0 0 ${width} ${WHITE_H + 1}`}
      role={onToggle ? 'group' : 'img'}
      aria-label={label}
      preserveAspectRatio="xMidYMid meet"
    >
      {all.filter((k) => !k.black).map(draw)}
      {all.filter((k) => k.black).map(draw)}
    </svg>
  );
}

/**
 * Legenda da janela de referência: Dó grave, Dó central e Mi agudo.
 */
export function TecladoRegua() {
  const high = RIGHT_HAND_RANGE.high;
  const whites = layout(high).filter((k) => !k.black);
  const centro = whites.findIndex((k) => k.midi === MIDDLE_C);
  return (
    <div className="teclado-regua" aria-hidden="true">
      <span>{midiPtName(RIGHT_HAND_RANGE.low)} grave</span>
      <span style={{ left: `${((centro + 0.5) / whites.length) * 100}%` }}>Dó central</span>
      <span>{midiPtName(high)} agudo</span>
    </div>
  );
}
