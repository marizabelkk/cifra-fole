/**
 * Painel do acorde atual (RF06): "Agora" e "Depois", e o desenho do instrumento
 * escolhido. Violão: o braço. Sanfona: teclado da mão direita e baixos da mão esquerda.
 * No computador são cards na lateral; no celular, uma gaveta embaixo.
 *
 * "Este acorde está errado?" abre o modo de correção do instrumento escolhido: na
 * sanfona, quem toca marca os botões dos baixos e as teclas; no violão, os dedos,
 * as cordas soltas ou abafadas, a casa inicial e a pestana. Cada correção vale para
 * o acorde em todas as músicas (ver correcoesRepository, accordion.ts e guitar.ts).
 */
import { useMemo, useState } from 'react';
import { useCorrecoes } from '../app/correcoes';
import type { Instrumento } from '../app/settings';
import {
  accordionFingering,
  LAYOUTS,
  rightHandKeys,
  type AccordionCorrection,
  type BassCount,
  type RightHandKey,
} from '../music/accordion';
import { chordNotes, describeChord, parseChord, prettySymbol, ptNote } from '../music/chords';
import { correctedShape, guitarShapeFor, shapeToCorrection, type GuitarCorrection } from '../music/guitar';
import { BaixosSanfona, type BotaoBaixo } from './BaixosSanfona';
import { DiagramaViolao, type EdicaoViolao } from './DiagramaViolao';
import { midiPtName, TecladoMaoDireita, TecladoRegua } from './TecladoMaoDireita';

interface Props {
  symbol: string;
  /** Próximo acorde da música (já transposto), ou null no último. */
  next: string | null;
  basses: BassCount;
  instrumento: Instrumento;
  variant: 'lateral' | 'gaveta';
  /** Gaveta: muda de valor quando ela deve abrir (clique num acorde, play). */
  abrirSinal?: number;
}

function useChordInfo(
  symbol: string,
  basses: BassCount,
  correcao: AccordionCorrection | null,
  correcaoViolao: GuitarCorrection | null,
) {
  return useMemo(() => {
    const chord = parseChord(symbol);
    if (!chord) return null;
    const keys = rightHandKeys(chord, basses, correcao);
    return {
      chord,
      description: describeChord(chord),
      notes: chordNotes(chord).map(ptNote),
      shape: guitarShapeFor(chord, correcaoViolao),
      violaoCorrigido: correcaoViolao !== null,
      fingering: accordionFingering(chord, basses, correcao),
      keys,
      keyNames: keys.map((k) => ptNote(k.note)),
      extras: keys.filter((k) => k.extra).map((k) => ptNote(k.note)),
    };
  }, [symbol, basses, correcao, correcaoViolao]);
}

type Info = NonNullable<ReturnType<typeof useChordInfo>>;

function ViolaoConteudo({ info, symbol, edicao }: { info: Info; symbol: string; edicao?: EdicaoViolao | null }) {
  if (edicao) {
    return <DiagramaViolao shape={correctedShape(edicao.valor)} symbol={symbol} edicao={edicao} />;
  }
  if (!info.shape) {
    return (
      <p className="sem-forma">
        Ainda não temos a forma deste acorde no violão. Notas: <strong>{info.notes.join(' · ')}</strong>
      </p>
    );
  }
  return (
    <div className="violao">
      <DiagramaViolao shape={info.shape} symbol={symbol} />
      <ul className="violao-legenda">
        <li>
          <span aria-hidden="true">×</span> não tocar a corda
        </li>
        <li>
          <span aria-hidden="true">○</span> corda solta
        </li>
        <li>
          <span className="legenda-ponto" aria-hidden="true" /> onde apertar
        </li>
        <li className="violao-casas mono">
          {info.shape.frets.map((f) => (f === null ? 'x' : f)).join(' ')}
        </li>
      </ul>
    </div>
  );
}

function Extras({ info }: { info: Info }) {
  if (info.extras.length === 0) return null;
  const todas = info.extras.length === info.keys.length;
  return (
    <p className="teclado-extras">
      <span className="teclado-extras-ponto" aria-hidden="true" />
      {todas
        ? 'Sem botão de acorde: a mão direita faz o acorde inteiro.'
        : `${info.extras.join(', ')}: só a mão direita toca (o baixo e o botão não têm).`}
    </p>
  );
}

/** Rascunho do modo de correção: botões (posição no desenho) e teclas (MIDI). */
interface Rascunho {
  baixos: BotaoBaixo[];
  teclas: number[];
}

interface Edicao {
  rascunho: Rascunho;
  alternarBaixo: (b: BotaoBaixo) => void;
  alternarTecla: (midi: number) => void;
}

function teclasDoRascunho(teclas: number[]): RightHandKey[] {
  return [...teclas].sort((a, b) => a - b).map((midi) => ({ midi, note: midiPtName(midi), extra: false }));
}

function TecladoConteudo({ info, resumo, edicao }: { info: Info; resumo?: boolean; edicao?: Edicao | null }) {
  if (edicao) {
    const keys = teclasDoRascunho(edicao.rascunho.teclas);
    return (
      <>
        <TecladoMaoDireita keys={keys} onToggle={edicao.alternarTecla} />
        <TecladoRegua />
        <p className="teclado-resumo">Teclas: {keys.map((k) => k.note).join(', ') || 'nenhuma'}</p>
      </>
    );
  }
  return (
    <>
      <TecladoMaoDireita keys={info.keys} />
      <TecladoRegua />
      {resumo ? (
        <p className="teclado-resumo">
          Teclas: {info.keyNames.join(', ')} · {info.fingering.description.replace(/^(Baixo|Contrabaixo)/, (b) => b.toLowerCase())}
          {info.extras.length > 0 && info.extras.length < info.keys.length && (
            <>
              <br />
              <span className="teclado-extras-ponto" aria-hidden="true" /> {info.extras.join(', ')}: só na mão direita
            </>
          )}
        </p>
      ) : (
        <Extras info={info} />
      )}
    </>
  );
}

function BaixosConteudo({ info, basses, edicao }: { info: Info; basses: BassCount; edicao?: Edicao | null }) {
  if (edicao) {
    return <BaixosSanfona basses={basses} apertados={edicao.rascunho.baixos} onToggle={edicao.alternarBaixo} />;
  }
  const f = info.fingering;
  const apertados = [f.bass, ...f.buttons].filter((p): p is NonNullable<typeof p> => p !== null);
  return (
    <>
      <BaixosSanfona basses={basses} apertados={apertados} alternativo={f.altBass} />
      {f.altDescription && <p className="sanfona-alt">{f.altDescription}.</p>}
    </>
  );
}

/** "Sua versão" + voltar ao automático, ou o botão que abre a correção. */
function Correcao({
  corrigido,
  dica,
  editando,
  onAbrir,
  onSalvar,
  onCancelar,
  onVoltar,
}: {
  corrigido: boolean;
  dica: string;
  editando: boolean;
  onAbrir: () => void;
  onSalvar: () => void;
  onCancelar: () => void;
  onVoltar: () => void;
}) {
  if (editando) {
    return (
      <div className="correcao correcao-editando" role="group" aria-label="Corrigir acorde">
        <p className="correcao-dica">{dica}</p>
        <div className="correcao-acoes">
          <button type="button" className="botao botao-primario" onClick={onSalvar}>
            Salvar minha versão
          </button>
          <button type="button" className="botao" onClick={onCancelar}>
            Cancelar
          </button>
        </div>
      </div>
    );
  }
  if (corrigido) {
    return (
      <div className="correcao">
        <span className="selo">Sua versão</span>
        <button type="button" className="link-botao" onClick={onAbrir}>
          Corrigir de novo
        </button>
        <button type="button" className="link-botao" onClick={onVoltar}>
          Voltar ao automático
        </button>
      </div>
    );
  }
  return (
    <div className="correcao">
      <button type="button" className="link-botao" onClick={onAbrir}>
        Este acorde está errado?
      </button>
    </div>
  );
}

function Avisos({ info }: { info: Info }) {
  return (
    <>
      {info.fingering.warnings.map((w) => (
        <p key={w} className="aviso">
          {w}
        </p>
      ))}
    </>
  );
}

function Depois({ next }: { next: string | null }) {
  if (!next) return null;
  return (
    <div className="depois" aria-label={`Depois: ${prettySymbol(next)}`}>
      <span className="overline">Depois</span>
      <span className="depois-nome display">{prettySymbol(next)}</span>
    </div>
  );
}

export function PainelAcorde({ symbol, next, basses, instrumento, variant, abrirSinal = 0 }: Props) {
  const correcoes = useCorrecoes();
  const correcaoSalva = correcoes.daSanfona(symbol);
  const correcaoViolao = correcoes.doViolao(symbol);
  const info = useChordInfo(symbol, basses, correcaoSalva, correcaoViolao);
  const [abaSanfona, setAbaSanfona] = useState<'teclado' | 'baixos'>('teclado');
  // Modo de correção (um por instrumento): começa com o que está na tela e fecha se
  // o acorde ou o instrumento mudar.
  const [rascunho, setRascunho] = useState<Rascunho | null>(null);
  const [rascunhoViolao, setRascunhoViolao] = useState<GuitarCorrection | null>(null);
  const [editadoEm, setEditadoEm] = useState(`${instrumento}|${symbol}`);
  if (`${instrumento}|${symbol}` !== editadoEm) {
    setEditadoEm(`${instrumento}|${symbol}`);
    setRascunho(null);
    setRascunhoViolao(null);
  }
  // No celular a gaveta começa recolhida (a cifra fica livre) e abre ao tocar num
  // acorde ou dar play. A troca automática de acorde não reabre se a pessoa recolheu.
  const [aberta, setAberta] = useState(false);
  const [ultimoSinal, setUltimoSinal] = useState(abrirSinal);
  if (abrirSinal !== ultimoSinal) {
    setUltimoSinal(abrirSinal);
    setAberta(true);
  }

  if (!info) {
    return (
      <div className="card">
        <p>Acorde não reconhecido: {symbol}</p>
      </div>
    );
  }

  const abrirCorrecao = () => {
    const f = info.fingering;
    setRascunho({
      baixos: [f.bass, ...f.buttons].flatMap((p) => (p ? [{ row: p.row, column: p.column }] : [])),
      teclas: info.keys.map((k) => k.midi),
    });
  };
  const edicao: Edicao | null = rascunho && {
    rascunho,
    alternarBaixo: (b) =>
      setRascunho((r) =>
        r && {
          ...r,
          baixos: r.baixos.some((x) => x.row === b.row && x.column === b.column)
            ? r.baixos.filter((x) => !(x.row === b.row && x.column === b.column))
            : [...r.baixos, b],
        },
      ),
    alternarTecla: (m) =>
      setRascunho((r) => r && { ...r, teclas: r.teclas.includes(m) ? r.teclas.filter((x) => x !== m) : [...r.teclas, m] }),
  };
  const salvarCorrecao = () => {
    if (!rascunho) return;
    const cols = LAYOUTS[basses].columns;
    void correcoes.salvarSanfona(symbol, {
      baixos: rascunho.baixos.map((b) => ({ row: b.row, note: cols[b.column] })),
      teclas: rascunho.teclas,
    });
    setRascunho(null);
  };
  const correcao = (
    <Correcao
      corrigido={Boolean(info.fingering.corrigido)}
      dica="Toque nos botões dos baixos e nas teclas para marcar como você toca este acorde."
      editando={rascunho !== null}
      onAbrir={abrirCorrecao}
      onSalvar={salvarCorrecao}
      onCancelar={() => setRascunho(null)}
      onVoltar={() => void correcoes.voltarAoAutomatico('sanfona', symbol)}
    />
  );

  const edicaoViolao: EdicaoViolao | null = rascunhoViolao && { valor: rascunhoViolao, onChange: setRascunhoViolao };
  const correcaoDoViolao = (
    <Correcao
      corrigido={info.violaoCorrigido}
      dica="Toque numa casa para pôr ou tirar o dedo, e acima do braço para alternar entre corda solta (○) e não tocar (×)."
      editando={rascunhoViolao !== null}
      onAbrir={() => setRascunhoViolao(shapeToCorrection(info.shape))}
      onSalvar={() => {
        if (rascunhoViolao) void correcoes.salvarViolao(symbol, rascunhoViolao);
        setRascunhoViolao(null);
      }}
      onCancelar={() => setRascunhoViolao(null)}
      onVoltar={() => void correcoes.voltarAoAutomatico('violao', symbol)}
    />
  );

  const shownSymbol = prettySymbol(symbol);
  const sanfona = instrumento === 'sanfona';
  const baseFret = info.shape?.baseFret ?? 1;
  const lastFret = info.shape
    ? Math.max(baseFret + 3, ...info.shape.frets.filter((x): x is number => x !== null))
    : 0;

  if (variant === 'gaveta') {
    return (
      <aside className={'gaveta' + (aberta ? ' is-open' : '')} aria-label="Acorde atual">
        <button
          type="button"
          className="gaveta-alca"
          aria-label={aberta ? 'Recolher painel do acorde' : 'Abrir painel do acorde'}
          aria-expanded={aberta}
          onClick={() => setAberta((a) => !a)}
        >
          <span />
        </button>
        <div className="gaveta-topo" aria-live="polite">
          <div className="gaveta-agora">
            <span className="overline">Agora</span>
            <div className="gaveta-nome display">{shownSymbol}</div>
            {!aberta && (
              <div className="gaveta-desc">{sanfona ? info.fingering.description : info.description}</div>
            )}
          </div>
          <Depois next={next} />
        </div>
        {aberta && (
          <>
            {sanfona && (
              <div className="segmentado segmentado-largo" role="tablist" aria-label="Mão">
                <button
                  type="button"
                  role="tab"
                  aria-selected={abaSanfona === 'teclado'}
                  onClick={() => setAbaSanfona('teclado')}
                >
                  Teclado · mão direita
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={abaSanfona === 'baixos'}
                  onClick={() => setAbaSanfona('baixos')}
                >
                  Baixos · mão esquerda
                </button>
              </div>
            )}
            <div className="gaveta-corpo">
              {!sanfona ? (
                <ViolaoConteudo info={info} symbol={symbol} edicao={edicaoViolao ?? undefined} />
              ) : abaSanfona === 'teclado' ? (
                <TecladoConteudo info={info} resumo edicao={edicao} />
              ) : (
                <>
                  {!edicao && <p className="sanfona-desc">{info.fingering.description}</p>}
                  <BaixosConteudo info={info} basses={basses} edicao={edicao} />
                </>
              )}
              {sanfona && !edicao && <Avisos info={info} />}
              {sanfona ? correcao : correcaoDoViolao}
            </div>
          </>
        )}
      </aside>
    );
  }

  return (
    <div className="painel">
      <section className="painel-acorde" aria-live="polite">
        <div className="painel-agora">
          <p className="overline">Agora</p>
          <h2 className="painel-nome display">{shownSymbol}</h2>
          <p className="painel-desc">{info.description}</p>
          {!sanfona && <p className="painel-notas">Notas: {info.notes.join(' · ')}</p>}
        </div>
        <Depois next={next} />
      </section>

      {!sanfona && (
        <section className="card" aria-labelledby="titulo-violao">
          <header className="card-topo">
            <h3 id="titulo-violao" className="title-3">
              Violão
            </h3>
            {info.shape && !edicaoViolao && (
              <span className="card-info">
                casas {baseFret} a {lastFret}
              </span>
            )}
          </header>
          <ViolaoConteudo info={info} symbol={symbol} edicao={edicaoViolao ?? undefined} />
          {correcaoDoViolao}
        </section>
      )}

      {sanfona && (
        <>
          <section className="card" aria-labelledby="titulo-teclado">
            <header className="card-topo">
              <h3 id="titulo-teclado" className="title-3">
                Mão direita · teclado
              </h3>
              <span className="card-info">notas do acorde</span>
            </header>
            {!edicao && <p className="sanfona-desc">Teclas: {info.keyNames.join(', ')}</p>}
            <TecladoConteudo info={info} edicao={edicao} />
          </section>

          <section className="card" aria-labelledby="titulo-sanfona">
            <header className="card-topo">
              <h3 id="titulo-sanfona" className="title-3">
                Mão esquerda · baixos
              </h3>
              <span className="card-info">{basses} baixos</span>
            </header>
            {!edicao && <p className="sanfona-desc">{info.fingering.description}</p>}
            <BaixosConteudo info={info} basses={basses} edicao={edicao} />
            {!edicao && <Avisos info={info} />}
          </section>
          {correcao}
        </>
      )}
    </div>
  );
}
