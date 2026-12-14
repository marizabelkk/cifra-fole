/**
 * Diagrama do violão em SVG: braço, casas, dedos, pestana, cordas soltas (○) e abafadas (×).
 *
 * Modo de correção (`edicao`): cada casa de cada corda vira um botão (põe/tira o dedo,
 * um por corda), a faixa acima do braço alterna solta/não tocar, e há controles para a
 * casa inicial (↑ ↓) e a pestana. Os alvos de toque têm pelo menos 44 px. As regras
 * de edição ficam em music/guitar.ts.
 */
import type { KeyboardEvent } from 'react';
import {
  alternarCasa,
  alternarSoltaOuAbafada,
  CASA_INICIAL_MAX,
  correctedShape,
  definirPestana,
  fretsToText,
  JANELA_CASAS,
  moverCasaInicial,
  NAO_TOCAR,
  nomeDaCorda,
  pestanaPadrao,
  type GuitarCorrection,
  type GuitarShape,
} from '../music/guitar';
import { Icon } from './Icon';

export interface EdicaoViolao {
  valor: GuitarCorrection;
  onChange: (c: GuitarCorrection) => void;
}

interface Props {
  shape: GuitarShape;
  symbol: string;
  /** Modo de correção: o desenho vira editável. */
  edicao?: EdicaoViolao | null;
}

interface Geometria {
  stringGap: number;
  fretGap: number;
  left: number;
  top: number;
  rows: number;
  baseFret: number;
}

function Braco({ shape, g, numerarCasas }: { shape: GuitarShape; g: Geometria; numerarCasas: boolean }) {
  const x = (s: number) => g.left + s * g.stringGap;
  const y = (row: number) => g.top + row * g.fretGap;
  const fretRow = (f: number) => f - g.baseFret; // 0 = primeira casa mostrada
  const dedo = Math.min(10, g.stringGap * 0.42);
  return (
    <>
      {/* × e ○ acima das cordas */}
      {shape.frets.map((f, s) =>
        f === null ? (
          <g key={s} className="dv-marca" transform={`translate(${x(s)} ${g.top - 14})`}>
            <path d="M-5 -5L5 5M5 -5L-5 5" />
          </g>
        ) : f === 0 ? (
          <circle key={s} className="dv-solta" cx={x(s)} cy={g.top - 14} r={5.5} />
        ) : null,
      )}

      {/* Casas */}
      {Array.from({ length: g.rows + 1 }, (_, r) => (
        <line key={r} className="dv-traste" x1={x(0)} x2={x(5)} y1={y(r)} y2={y(r)} />
      ))}
      {g.baseFret === 1 && (
        <rect className="dv-pestana-braco" x={x(0) - 1} y={g.top - 5} width={g.stringGap * 5 + 2} height={6} rx={1} />
      )}
      {numerarCasas
        ? Array.from({ length: g.rows }, (_, r) => (
            <text key={r} className="dv-casa" x={g.left - 14} y={y(r) + g.fretGap / 2 + 5} textAnchor="end">
              {g.baseFret + r}
            </text>
          ))
        : g.baseFret !== 1 && (
            <text className="dv-casa" x={g.left - 12} y={y(0) + g.fretGap / 2 + 5} textAnchor="end">
              {g.baseFret}ª
            </text>
          )}

      {/* Cordas */}
      {shape.frets.map((_, s) => (
        <line key={s} className="dv-corda" x1={x(s)} x2={x(s)} y1={g.top} y2={y(g.rows)} />
      ))}

      {/* Pestana */}
      {shape.barre && fretRow(shape.barre.fret) >= 0 && fretRow(shape.barre.fret) < g.rows && (
        <rect
          className="dv-dedo"
          x={x(shape.barre.from) - dedo}
          y={y(fretRow(shape.barre.fret)) + g.fretGap / 2 - dedo}
          width={(shape.barre.to - shape.barre.from) * g.stringGap + dedo * 2}
          height={dedo * 2}
          rx={dedo}
        />
      )}

      {/* Dedos */}
      {shape.frets.map((f, s) =>
        f !== null && f > 0 && fretRow(f) >= 0 && fretRow(f) < g.rows ? (
          <circle key={s} className="dv-dedo" cx={x(s)} cy={y(fretRow(f)) + g.fretGap / 2} r={dedo} />
        ) : null,
      )}
    </>
  );
}

export function DiagramaViolao({ shape, symbol, edicao }: Props) {
  if (edicao) return <DiagramaEditavel edicao={edicao} symbol={symbol} />;

  const fretted = shape.frets.filter((f): f is number => f !== null && f > 0);
  const lastFret = Math.max(fretted.length ? Math.max(...fretted) : 1, shape.barre?.fret ?? 1);
  const g: Geometria = {
    stringGap: 24,
    fretGap: 30,
    left: 30,
    top: 30,
    rows: Math.max(4, lastFret - shape.baseFret + 1),
    baseFret: shape.baseFret,
  };
  const width = g.left + g.stringGap * 5 + 20;
  const height = g.top + g.fretGap * g.rows + 12;

  return (
    <svg
      className="diagrama-violao"
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      role="img"
      aria-label={`Violão, ${symbol}: ${fretsToText(shape.frets)} (da 6ª para a 1ª corda)`}
    >
      <Braco shape={shape} g={g} numerarCasas={false} />
    </svg>
  );
}

/** Ativa com Enter ou Espaço (os alvos do SVG fazem papel de botão). */
function teclaAtiva(acao: () => void) {
  return (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      acao();
    }
  };
}

function estadoDaCorda(v: number): string {
  if (v === NAO_TOCAR) return 'não tocar';
  if (v === 0) return 'solta';
  return `dedo na casa ${v}`;
}

function DiagramaEditavel({ edicao, symbol }: { edicao: EdicaoViolao; symbol: string }) {
  const c = edicao.valor;
  const shape = correctedShape(c);
  // Alvos de toque de 44 px de largura e 48 px de altura; faixa de 44 px acima do braço.
  const g: Geometria = { stringGap: 44, fretGap: 48, left: 46, top: 56, rows: JANELA_CASAS, baseFret: c.casaInicial };
  const width = g.left + g.stringGap * 5 + 30;
  const height = g.top + g.fretGap * g.rows + 10;
  const x = (s: number) => g.left + s * g.stringGap;
  const muda = edicao.onChange;
  const casas = Array.from({ length: JANELA_CASAS }, (_, r) => c.casaInicial + r);
  const ultimaCasa = casas[casas.length - 1];

  return (
    <div className="violao-edicao">
      <svg
        className="diagrama-violao is-editando"
        viewBox={`0 0 ${width} ${height}`}
        width={width}
        height={height}
        role="group"
        aria-label={`Corrigir o violão de ${symbol}: ${fretsToText(shape.frets)}`}
      >
        <Braco shape={shape} g={g} numerarCasas />

        {/* Acima do braço: solta ↔ não tocar */}
        {c.cordas.map((v, s) => (
          <rect
            key={`topo-${s}`}
            className="dv-alvo"
            x={x(s) - g.stringGap / 2}
            y={g.top - 50}
            width={g.stringGap}
            height={44}
            rx={8}
            role="button"
            tabIndex={0}
            aria-label={`${nomeDaCorda(s)}: ${estadoDaCorda(v)}. Alternar entre solta e não tocar`}
            onClick={() => muda(alternarSoltaOuAbafada(c, s))}
            onKeyDown={teclaAtiva(() => muda(alternarSoltaOuAbafada(c, s)))}
          />
        ))}

        {/* Casas: põe ou tira o dedo */}
        {casas.map((casa, r) =>
          c.cordas.map((v, s) => (
            <rect
              key={`${casa}-${s}`}
              className="dv-alvo"
              x={x(s) - g.stringGap / 2}
              y={g.top + r * g.fretGap}
              width={g.stringGap}
              height={g.fretGap}
              role="button"
              tabIndex={0}
              aria-pressed={v === casa}
              aria-label={`${nomeDaCorda(s)}, casa ${casa}`}
              onClick={() => muda(alternarCasa(c, s, casa))}
              onKeyDown={teclaAtiva(() => muda(alternarCasa(c, s, casa)))}
            />
          )),
        )}
      </svg>

      <div className="violao-edicao-controles">
        <div className="violao-casa-inicial" role="group" aria-label="Casa inicial do desenho">
          <span className="rotulo">Casa inicial</span>
          <button
            type="button"
            className="botao botao-icone"
            aria-label="Diminuir a casa inicial"
            disabled={c.casaInicial <= 1}
            onClick={() => muda(moverCasaInicial(c, -1))}
          >
            <Icon name="chevronUp" />
          </button>
          <strong className="violao-casa-numero" aria-live="polite">
            {c.casaInicial}ª
          </strong>
          <button
            type="button"
            className="botao botao-icone"
            aria-label="Aumentar a casa inicial"
            disabled={c.casaInicial >= CASA_INICIAL_MAX}
            onClick={() => muda(moverCasaInicial(c, 1))}
          >
            <Icon name="chevronDown" />
          </button>
        </div>

        <label className="opcao violao-pestana-opcao">
          <input
            type="checkbox"
            checked={c.pestana !== null}
            onChange={(e) => muda(definirPestana(c, e.target.checked ? pestanaPadrao(c) : null))}
          />
          Pestana
        </label>

        {c.pestana && (
          <div className="violao-pestana" role="group" aria-label="Pestana">
            <label>
              <span className="rotulo">Casa</span>
              <select
                className="campo"
                value={c.pestana.casa}
                onChange={(e) => muda(definirPestana(c, { ...c.pestana!, casa: Number(e.target.value) }))}
              >
                {casas.map((casa) => (
                  <option key={casa} value={casa}>
                    {casa}ª
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="rotulo">Da corda</span>
              <select
                className="campo"
                value={c.pestana.daCorda}
                onChange={(e) => muda(definirPestana(c, { ...c.pestana!, daCorda: Number(e.target.value) }))}
              >
                {[0, 1, 2, 3, 4].map((s) => (
                  <option key={s} value={s}>
                    {nomeDaCorda(s)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span className="rotulo">Até a corda</span>
              <select
                className="campo"
                value={c.pestana.ateCorda}
                onChange={(e) => muda(definirPestana(c, { ...c.pestana!, ateCorda: Number(e.target.value) }))}
              >
                {[1, 2, 3, 4, 5].map((s) => (
                  <option key={s} value={s}>
                    {nomeDaCorda(s)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
        <p className="violao-edicao-resumo mono" aria-live="polite">
          {fretsToText(shape.frets)} · casas {c.casaInicial} a {ultimaCasa}
        </p>
      </div>
    </div>
  );
}
