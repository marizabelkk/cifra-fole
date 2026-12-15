/**
 * Card de um acorde na aba Acordes: nome (ou nomes enarmônicos), descrição,
 * desenho do instrumento escolhido, músicas que usam e "Já sei".
 * Sanfona: teclado pequeno, trecho dos baixos e o texto, com a correção de quem toca se houver.
 */
import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useCorrecoes } from '../app/correcoes';
import type { Instrumento } from '../app/settings';
import { accordionFingering, pressedButtons, rightHandKeys, shortDescription, type BassCount } from '../music/accordion';
import { chordNotes, describeChord, parseChord, prettySymbol, ptNote } from '../music/chords';
import { guitarShapeFor } from '../music/guitar';
import type { AcordeDasMusicas } from '../music/meusAcordes';
import { BaixosTrecho } from './BaixosTrecho';
import { DiagramaViolao } from './DiagramaViolao';
import { Icon } from './Icon';
import { LinkArtista } from './LinkArtista';
import { TecladoMaoDireita } from './TecladoMaoDireita';

const MUSICAS_VISIVEIS = 3;

/** Nome mostrado: "A♯7 / B♭7" quando o acorde aparece com dois nomes. */
export function nomeDoCard(acorde: AcordeDasMusicas): string {
  return acorde.nomes.map(prettySymbol).join(' / ');
}

/**
 * Nome usado para o desenho e para o painel: o que tem correção salva no instrumento
 * escolhido, se algum tiver; senão o mais usado.
 */
export function simboloDoCard(acorde: AcordeDasMusicas, correcaoDe: (simbolo: string) => unknown): string {
  return acorde.nomes.find((n) => correcaoDe(n) !== null) ?? acorde.nomes[0];
}

interface Props {
  acorde: AcordeDasMusicas;
  instrumento: Instrumento;
  basses: BassCount;
  sabido: boolean;
  onAlternarSabido: () => void;
  onAbrir: (simbolo: string) => void;
}

export function CardAcorde({ acorde, instrumento, basses, sabido, onAlternarSabido, onAbrir }: Props) {
  const { daSanfona, doViolao } = useCorrecoes();
  const busca = instrumento === 'violao' ? doViolao : daSanfona;
  const simbolo = simboloDoCard(acorde, busca);
  const correcao = daSanfona(simbolo);
  const correcaoViolao = doViolao(simbolo);
  const info = useMemo(() => {
    const chord = parseChord(simbolo);
    if (!chord) return null;
    const keys = rightHandKeys(chord, basses, correcao);
    const digitacao = accordionFingering(chord, basses, correcao);
    return {
      descricao: describeChord(chord),
      notas: chordNotes(chord).map(ptNote),
      shape: guitarShapeFor(chord, correcaoViolao),
      baixos: shortDescription(digitacao),
      apertados: pressedButtons(digitacao),
      keys,
      teclas: keys.map((k) => ptNote(k.note)),
    };
  }, [simbolo, basses, correcao, correcaoViolao]);

  const nome = nomeDoCard(acorde);
  const total = acorde.musicas.length;
  const visiveis = acorde.musicas.slice(0, MUSICAS_VISIVEIS);
  const resto = total - visiveis.length;

  return (
    <li className="card card-acorde">
      <div className="card-acorde-topo">
        <h3 className="card-acorde-titulo">
          <button
            type="button"
            className="card-acorde-nome display"
            onClick={() => onAbrir(simbolo)}
            aria-label={`Abrir o acorde ${nome}`}
          >
            {nome}
          </button>
        </h3>
        <span className="chip chip-forte">
          em {total} {total === 1 ? 'música' : 'músicas'}
        </span>
      </div>
      <p className="card-acorde-desc">{info?.descricao ?? 'Acorde não reconhecido'}</p>

      {info && (
        <div className="card-acorde-desenho">
          {instrumento === 'violao' ? (
            info.shape ? (
              <DiagramaViolao shape={info.shape} symbol={simbolo} />
            ) : (
              <p className="sem-forma">
                Ainda não temos a forma deste acorde no violão. Notas: <strong>{info.notas.join(' · ')}</strong>
              </p>
            )
          ) : (
            <>
              <TecladoMaoDireita keys={info.keys} />
              <p className="card-acorde-legenda">
                <strong>Teclas:</strong> {info.teclas.join(', ')}
              </p>
              <BaixosTrecho basses={basses} apertados={info.apertados} />
              <p className="card-acorde-legenda">
                <strong>Baixos:</strong> {info.baixos}
              </p>
            </>
          )}
        </div>
      )}

      <p className="card-acorde-musicas">
        {visiveis.map((m, i) => (
          <span key={m.id}>
            {i > 0 && ', '}
            <Link to={`/musica/${m.id}`}>{m.titulo}</Link>
            {m.artista?.trim() && (
              <>
                {' · '}
                <LinkArtista nome={m.artista} />
              </>
            )}
          </span>
        ))}
        {resto > 0 && ` e mais ${resto}`}
      </p>

      <button
        type="button"
        className={'botao card-acorde-sei' + (sabido ? ' is-active' : '')}
        aria-label={sabido ? `Já sei ${nome}, desmarcar` : `Marcar como aprendido: ${nome}`}
        onClick={onAlternarSabido}
      >
        {sabido ? (
          <>
            <Icon name="check" size={18} /> Já sei
          </>
        ) : (
          'Marcar como aprendido'
        )}
      </button>
    </li>
  );
}
