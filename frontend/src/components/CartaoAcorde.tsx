/**
 * Cartão do acorde ao passar o mouse na cifra: mostra como tocar sem abrir o painel.
 *
 * `AreaComCartao` envolve a cifra e escuta o mouse e o foco num lugar só. O cartão é
 * montado apenas para o acorde apontado, e abrir ou fechar não desenha a cifra de novo
 * (a rolagem automática continua leve). Ele fica preso à página, então acompanha o
 * acorde quando ela rola, sem conta por quadro.
 *
 * Toque não abre o cartão: no celular, tocar no acorde abre a gaveta.
 */
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { useCorrecoes } from '../app/correcoes';
import type { Instrumento } from '../app/settings';
import { accordionFingering, pressedButtons, rightHandKeys, shortDescription, type BassCount } from '../music/accordion';
import { chordNotes, describeChord, parseChord, prettySymbol, ptNote } from '../music/chords';
import { guitarShapeFor } from '../music/guitar';
import { BaixosTrecho } from './BaixosTrecho';
import { DiagramaViolao } from './DiagramaViolao';
import { TecladoMaoDireita } from './TecladoMaoDireita';

/** Tempo com o mouse em cima do acorde até abrir (para não piscar quando ele só passa). */
export const ESPERA_CARTAO = 300;

const MARGEM = 8; // distância mínima da borda da tela
const DISTANCIA = 10; // entre o acorde e o cartão (cabe a setinha)
const SETA_MIN = 18; // a setinha não encosta no canto arredondado

interface Retangulo {
  left: number;
  top: number;
  width: number;
  height: number;
}

/**
 * Posição do cartão na tela: embaixo do acorde; em cima se não couber embaixo; deslocado
 * para a esquerda se não couber à direita. `seta` é a distância da setinha até a
 * esquerda do cartão.
 */
export function posicaoDoCartao(
  acorde: Retangulo,
  cartao: { width: number; height: number },
  tela: { width: number; height: number },
): { left: number; top: number; acima: boolean; seta: number } {
  const embaixo = acorde.top + acorde.height + DISTANCIA;
  const emCima = acorde.top - DISTANCIA - cartao.height;
  const sobraEmbaixo = tela.height - MARGEM - (embaixo + cartao.height);
  // Sem espaço em nenhum dos lados: fica no que corta menos.
  const acima = sobraEmbaixo < 0 && (emCima >= MARGEM || emCima - MARGEM > sobraEmbaixo);
  const maxLeft = tela.width - MARGEM - cartao.width;
  const left = Math.max(MARGEM, Math.min(acorde.left - SETA_MIN, maxLeft));
  const centro = acorde.left + acorde.width / 2 - left;
  const seta = Math.max(SETA_MIN, Math.min(centro, cartao.width - SETA_MIN));
  return { left, top: acima ? emCima : embaixo, acima, seta };
}

interface AreaProps {
  instrumento: Instrumento;
  basses: BassCount;
  children: ReactNode;
}

interface Aberto {
  el: HTMLElement;
  simbolo: string;
}

const acordeEm = (alvo: EventTarget | null): HTMLElement | null =>
  alvo instanceof Element ? alvo.closest<HTMLElement>('[data-acorde]') : null;

export function AreaComCartao({ instrumento, basses, children }: AreaProps) {
  const [aberto, setAberto] = useState<Aberto | null>(null);
  const espera = useRef<number | undefined>(undefined);
  const clicando = useRef(false);

  const abrir = (el: HTMLElement) => setAberto({ el, simbolo: el.dataset.acorde ?? '' });
  const fechar = () => {
    window.clearTimeout(espera.current);
    setAberto(null);
  };

  useEffect(() => () => window.clearTimeout(espera.current), []);

  const estaAberto = aberto !== null;
  useEffect(() => {
    if (!estaAberto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAberto(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [estaAberto]);

  const aoEntrar = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const el = acordeEm(e.target);
    if (!el || el === acordeEm(e.relatedTarget)) return;
    window.clearTimeout(espera.current);
    espera.current = window.setTimeout(() => abrir(el), ESPERA_CARTAO);
  };
  const aoSair = (e: PointerEvent) => {
    const el = acordeEm(e.target);
    if (el && el !== acordeEm(e.relatedTarget)) fechar();
  };
  // Só o foco do teclado (Tab): o clique também dá foco, e ele abre o painel.
  const aoFocar = (e: FocusEvent) => {
    const el = acordeEm(e.target);
    if (!clicando.current && el?.matches(':focus-visible')) abrir(el);
  };
  const aoApertar = () => {
    fechar();
    // O foco do clique vem logo em seguida, antes do próximo timer.
    clicando.current = true;
    window.setTimeout(() => (clicando.current = false));
  };

  return (
    <div
      onPointerOver={aoEntrar}
      onPointerOut={aoSair}
      onPointerDown={aoApertar}
      onFocus={aoFocar}
      onBlur={fechar}
      // A cifra também rola para o lado: o acorde sairia de baixo do cartão.
      onScrollCapture={fechar}
    >
      {children}
      {aberto && <CartaoAcorde alvo={aberto.el} simbolo={aberto.simbolo} instrumento={instrumento} basses={basses} />}
    </div>
  );
}

function CartaoAcorde({
  alvo,
  simbolo,
  instrumento,
  basses,
}: {
  alvo: HTMLElement;
  simbolo: string;
  instrumento: Instrumento;
  basses: BassCount;
}) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<ReturnType<typeof posicaoDoCartao> | null>(null);

  useEffect(() => {
    alvo.setAttribute('aria-describedby', id);
    return () => alvo.removeAttribute('aria-describedby');
  }, [alvo, id]);

  useLayoutEffect(() => {
    const cartao = ref.current;
    if (!cartao) return;
    const p = posicaoDoCartao(
      alvo.getBoundingClientRect(),
      { width: cartao.offsetWidth, height: cartao.offsetHeight },
      { width: document.documentElement.clientWidth, height: window.innerHeight },
    );
    // Da tela para a página: assim o cartão rola junto com o acorde.
    setPos({ ...p, left: p.left + window.scrollX, top: p.top + window.scrollY });
  }, [alvo, simbolo, instrumento]);

  return createPortal(
    <div
      ref={ref}
      id={id}
      role="tooltip"
      className={'balao-acorde' + (pos?.acima ? ' is-acima' : '')}
      style={pos ? { left: pos.left, top: pos.top } : { left: 0, top: 0, visibility: 'hidden' }}
    >
      <span className="balao-seta" style={{ left: pos?.seta }} aria-hidden="true" />
      <div className="balao-topo">
        <strong className="balao-nome display">{prettySymbol(simbolo)}</strong>
        <span className="balao-dica" aria-hidden="true">
          clique para ver mais
        </span>
      </div>
      <Conteudo simbolo={simbolo} instrumento={instrumento} basses={basses} />
    </div>,
    document.body,
  );
}

function Conteudo({ simbolo, instrumento, basses }: { simbolo: string; instrumento: Instrumento; basses: BassCount }) {
  const { daSanfona, doViolao } = useCorrecoes();
  const chord = useMemo(() => parseChord(simbolo), [simbolo]);
  if (!chord) return <p className="balao-desc">Acorde não reconhecido</p>;

  const descricao = <p className="balao-desc">{describeChord(chord)}</p>;

  if (instrumento === 'violao') {
    const shape = guitarShapeFor(chord, doViolao(simbolo));
    if (!shape) {
      return (
        <>
          {descricao}
          <p className="balao-texto">Sem forma no violão. Notas: {chordNotes(chord).map(ptNote).join(' · ')}</p>
        </>
      );
    }
    // Casas de dois dígitos precisam de espaço para não se misturar ("x 10 12 12 11 10").
    const separador = shape.frets.some((f) => f !== null && f > 9) ? ' ' : '';
    return (
      <>
        {descricao}
        <div className="balao-violao">
          <DiagramaViolao shape={shape} symbol={simbolo} />
          <span className="balao-tablatura mono">{shape.frets.map((f) => f ?? 'x').join(separador)}</span>
        </div>
      </>
    );
  }

  const correcao = daSanfona(simbolo);
  const digitacao = accordionFingering(chord, basses, correcao);
  const keys = rightHandKeys(chord, basses, correcao);
  return (
    <>
      {descricao}
      <div className="balao-sanfona">
        <div className="balao-mao">
          <span className="balao-rotulo">Mão direita</span>
          <TecladoMaoDireita keys={keys} />
          <span className="balao-teclas">{keys.map((k) => ptNote(k.note)).join(', ')}</span>
        </div>
        <div className="balao-mao">
          <span className="balao-rotulo">Baixos</span>
          <BaixosTrecho basses={basses} apertados={pressedButtons(digitacao)} />
        </div>
      </div>
      <p className="balao-texto">{shortDescription(digitacao)}</p>
    </>
  );
}
