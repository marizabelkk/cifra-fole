/**
 * Aba Acordes ("Meus acordes"): todos os acordes das músicas salvas, no tom em
 * que cada uma foi deixada, com o que já sabe, o que falta e o que aprender primeiro.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useCorrecoes } from '../app/correcoes';
import { useSettings } from '../app/settings';
import { CardAcorde, nomeDoCard, simboloDoCard } from '../components/CardAcorde';
import { Icon } from '../components/Icon';
import { PainelAcorde } from '../components/PainelAcorde';
import { prettySymbol } from '../music/chords';
import {
  aprendaPrimeiro,
  estaSabido,
  filtrarAcordes,
  juntarAcordes,
  type AcordeDasMusicas,
  type FiltroAcordes,
} from '../music/meusAcordes';
import { acordesRepository } from '../storage/acordesRepository';
import { songRepository, type Song } from '../storage/songRepository';

const FILTROS: { v: FiltroAcordes; t: string }[] = [
  { v: 'aprender', t: 'Para aprender' },
  { v: 'sei', t: 'Já sei' },
  { v: 'todos', t: 'Todos' },
];

export function Acordes() {
  const { instrumento, setInstrumento, basses } = useSettings();
  const { daSanfona, doViolao } = useCorrecoes();
  const [songs, setSongs] = useState<Song[] | null>(null);
  const [sabidos, setSabidos] = useState<ReadonlySet<string>>(new Set());
  const [filtro, setFiltro] = useState<FiltroAcordes>('aprender');
  const [aberto, setAberto] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    Promise.all([songRepository.listar(), acordesRepository.listar()])
      .then(([lista, marcados]) => {
        if (!vivo) return;
        setSongs(lista);
        setSabidos(new Set(marcados));
      })
      .catch(() => {
        if (vivo) setSongs([]);
      });
    return () => {
      vivo = false;
    };
  }, []);

  const acordes = useMemo(() => juntarAcordes(songs ?? []), [songs]);
  const visiveis = useMemo(() => filtrarAcordes(acordes, sabidos, filtro), [acordes, sabidos, filtro]);
  const primeiros = useMemo(() => aprendaPrimeiro(acordes, sabidos), [acordes, sabidos]);
  const total = acordes.length;
  const quantosSei = acordes.filter((a) => estaSabido(a, sabidos)).length;
  const contagem: Record<FiltroAcordes, number> = { aprender: total - quantosSei, sei: quantosSei, todos: total };
  const pct = total ? Math.round((quantosSei / total) * 100) : 0;

  const alternarSabido = async (acorde: AcordeDasMusicas) => {
    if (estaSabido(acorde, sabidos)) {
      // Desmarca todos os nomes do acorde (A#7 e Bb7 são o mesmo card).
      for (const n of acorde.nomes) await acordesRepository.desmarcar(n);
      setSabidos((s) => new Set([...s].filter((n) => !acorde.nomes.includes(n))));
    } else {
      await acordesRepository.marcar(acorde.nomes[0]);
      setSabidos((s) => new Set([...s, acorde.nomes[0]]));
    }
  };

  const simboloDe = (a: AcordeDasMusicas) => simboloDoCard(a, instrumento === 'violao' ? doViolao : daSanfona);
  const fechar = useCallback(() => setAberto(null), []);

  if (songs === null) return <div className="pagina" aria-busy="true" />;

  const nMusicas = songs.length;

  return (
    <div className="pagina pagina-acordes">
      <section className="acordes-topo">
        <div className="card acordes-resumo">
          <h1 className="title-1">Meus acordes</h1>
          <p className="muted">
            {nMusicas === 1 ? 'Todos os acordes da sua música.' : `Todos os acordes das suas ${nMusicas} músicas.`}{' '}
            Marque os que você já sabe e veja o que falta aprender.
          </p>
          <div className="acordes-progresso">
            <p>
              <strong className="acordes-progresso-numero">{quantosSei}</strong> de {total}{' '}
              {total === 1 ? 'acorde que você já sabe' : 'acordes que você já sabe'}
            </p>
            <span className="muted">{pct}%</span>
          </div>
          <div
            className="barra"
            role="progressbar"
            aria-label="Acordes que você já sabe"
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={quantosSei}
            aria-valuetext={`${quantosSei} de ${total}`}
          >
            <span style={{ width: `${pct}%` }} />
          </div>
        </div>

        {total > 0 && (
          <section className="acordes-primeiro" aria-labelledby="titulo-primeiro">
            <h2 id="titulo-primeiro" className="overline">
              Aprenda primeiro
            </h2>
            {primeiros.length > 0 ? (
              <>
                <ul className="acordes-primeiro-lista">
                  {primeiros.map((a) => (
                    <li key={a.id}>
                      <button
                        type="button"
                        className="acordes-primeiro-chip display"
                        onClick={() => setAberto(simboloDe(a))}
                        aria-label={`Abrir o acorde ${nomeDoCard(a)}`}
                      >
                        {nomeDoCard(a)}
                      </button>
                    </li>
                  ))}
                </ul>
                <p>São os que mais aparecem nas músicas que você ainda não domina.</p>
              </>
            ) : (
              <p>Você já sabe todos os acordes das suas músicas.</p>
            )}
          </section>
        )}
      </section>

      {nMusicas === 0 ? (
        <div className="vazio">
          <p>Nenhuma música salva ainda. Os acordes aparecem aqui quando você salvar uma cifra.</p>
          <Link to="/nova" className="botao botao-primario">
            <Icon name="plus" size={18} /> Adicionar música
          </Link>
        </div>
      ) : (
        <section aria-label="Acordes">
          <div className="acordes-barra">
            <div className="alternador" role="group" aria-label="Filtrar acordes">
              {FILTROS.map((f) => (
                <button key={f.v} type="button" aria-pressed={filtro === f.v} onClick={() => setFiltro(f.v)}>
                  {f.t} · {contagem[f.v]}
                </button>
              ))}
            </div>
            <div className="acordes-barra-direita">
              <span className="muted">Ordenado por: mais usados</span>
              <div className="instrumento" role="group" aria-label="Instrumento">
                <button type="button" aria-pressed={instrumento === 'violao'} onClick={() => setInstrumento('violao')}>
                  Violão
                </button>
                <button
                  type="button"
                  aria-pressed={instrumento === 'sanfona'}
                  onClick={() => setInstrumento('sanfona')}
                >
                  Sanfona
                </button>
              </div>
            </div>
          </div>

          {visiveis.length === 0 ? (
            <div className="vazio">
              <p>
                {filtro === 'aprender'
                  ? 'Você já sabe todos os acordes das suas músicas.'
                  : filtro === 'sei'
                    ? 'Nenhum acorde marcado como aprendido ainda.'
                    : 'Suas músicas ainda não têm acordes.'}
              </p>
            </div>
          ) : (
            <ul className="grade-acordes">
              {visiveis.map((a) => (
                <CardAcorde
                  key={a.id}
                  acorde={a}
                  instrumento={instrumento}
                  basses={basses}
                  sabido={estaSabido(a, sabidos)}
                  onAlternarSabido={() => void alternarSabido(a)}
                  onAbrir={setAberto}
                />
              ))}
            </ul>
          )}
        </section>
      )}

      {aberto && <ModalAcorde simbolo={aberto} onFechar={fechar} />}
    </div>
  );
}

/** Painel completo do acorde (o mesmo da tela da música), numa janela por cima. */
function ModalAcorde({ simbolo, onFechar }: { simbolo: string; onFechar: () => void }) {
  const { basses, instrumento } = useSettings();
  const botaoFechar = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const anterior = document.activeElement as HTMLElement | null;
    botaoFechar.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onFechar();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      anterior?.focus?.();
    };
  }, [onFechar]);

  return (
    <div className="modal-fundo" onClick={onFechar}>
      <div
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={`Acorde ${prettySymbol(simbolo)}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button ref={botaoFechar} type="button" className="botao botao-icone modal-fechar" onClick={onFechar} aria-label="Fechar">
          <Icon name="x" />
        </button>
        <PainelAcorde symbol={simbolo} next={null} basses={basses} instrumento={instrumento} variant="lateral" />
      </div>
    </div>
  );
}
