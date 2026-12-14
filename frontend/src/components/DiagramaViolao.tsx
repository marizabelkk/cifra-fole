/** Diagrama do violão em SVG: braço, casas, dedos, cordas soltas (○) e abafadas (×). */
import { fretsToText, type GuitarShape } from '../music/guitar';

interface Props {
  shape: GuitarShape;
  symbol: string;
}

const STRING_GAP = 24;
const FRET_GAP = 30;
const LEFT = 30;
const TOP = 30;

export function DiagramaViolao({ shape, symbol }: Props) {
  const fretted = shape.frets.filter((f): f is number => f !== null && f > 0);
  const lastFret = fretted.length ? Math.max(...fretted) : 1;
  const rows = Math.max(4, lastFret - shape.baseFret + 1);
  const width = LEFT + STRING_GAP * 5 + 20;
  const height = TOP + FRET_GAP * rows + 12;
  const x = (s: number) => LEFT + s * STRING_GAP;
  const y = (row: number) => TOP + row * FRET_GAP;
  const fretRow = (f: number) => f - shape.baseFret; // 0 = primeira casa mostrada

  return (
    <svg
      className="diagrama-violao"
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      role="img"
      aria-label={`Violão, ${symbol}: ${fretsToText(shape.frets)} (da 6ª para a 1ª corda)`}
    >
      {/* × e ○ acima das cordas */}
      {shape.frets.map((f, s) =>
        f === null ? (
          <g key={s} className="dv-marca" transform={`translate(${x(s)} ${TOP - 14})`}>
            <path d="M-5 -5L5 5M5 -5L-5 5" />
          </g>
        ) : f === 0 ? (
          <circle key={s} className="dv-solta" cx={x(s)} cy={TOP - 14} r={5.5} />
        ) : null,
      )}

      {/* Casas */}
      {Array.from({ length: rows + 1 }, (_, r) => (
        <line key={r} className="dv-traste" x1={x(0)} x2={x(5)} y1={y(r)} y2={y(r)} />
      ))}
      {shape.baseFret === 1 ? (
        <rect className="dv-pestana-braco" x={x(0) - 1} y={TOP - 5} width={STRING_GAP * 5 + 2} height={6} rx={1} />
      ) : (
        <text className="dv-casa" x={LEFT - 12} y={y(0) + FRET_GAP / 2 + 5} textAnchor="end">
          {shape.baseFret}ª
        </text>
      )}

      {/* Cordas */}
      {shape.frets.map((_, s) => (
        <line key={s} className="dv-corda" x1={x(s)} x2={x(s)} y1={TOP} y2={y(rows)} />
      ))}

      {/* Pestana */}
      {shape.barre && (
        <rect
          className="dv-dedo"
          x={x(shape.barre.from) - 10}
          y={y(fretRow(shape.barre.fret)) + FRET_GAP / 2 - 10}
          width={(shape.barre.to - shape.barre.from) * STRING_GAP + 20}
          height={20}
          rx={10}
        />
      )}

      {/* Dedos */}
      {shape.frets.map((f, s) =>
        f !== null && f > 0 ? (
          <circle key={s} className="dv-dedo" cx={x(s)} cy={y(fretRow(f)) + FRET_GAP / 2} r={10} />
        ) : null,
      )}
    </svg>
  );
}
