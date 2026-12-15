/** Música aberta: cifra, acordes, transposição, tamanho da letra, rolagem e painel do acorde. */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AreaComCartao } from '../components/CartaoAcorde';
import { Cifra } from '../components/Cifra';
import { Icon } from '../components/Icon';
import { LinkArtista } from '../components/LinkArtista';
import { PainelAcorde } from '../components/PainelAcorde';
import { PlayerVideo } from '../components/PlayerVideo';
import { useSettings } from '../app/settings';
import { SCROLL_SPEEDS, useAutoScroll, useMediaQuery } from '../app/hooks';
import {
  chordOccurrences,
  nextOccurrence,
  occurrenceAt,
  ocorrenciasEscondidas,
  readingY,
  type ChordLinePosition,
} from '../app/acordeAtual';
import { parseSheet } from '../music/parser';
import { prettySymbol } from '../music/chords';
import {
  formatKey,
  keyUsesFlats,
  mod12,
  songOriginalKey,
  transposeChord,
  transposeKey,
} from '../music/transpose';
import { ESPERAS_REPETIR, lerEspera } from '../storage/configuracoesRepository';
import { songRepository, type Song } from '../storage/songRepository';

/** Mantém a transposição entre −5 e +6 semitons. */
function wrap(semitones: number): number {
  const m = mod12(semitones);
  return m > 6 ? m - 12 : m;
}

export function Musica() {
  const { id = '' } = useParams();
  const [song, setSong] = useState<Song | null | undefined>(undefined);

  useEffect(() => {
    let alive = true;
    songRepository
      .buscar(id)
      .then((s) => {
        if (!alive) return;
        setSong(s);
        // Só para a ordem da lista: se falhar (sem rede), não atrapalha.
        if (s) songRepository.atualizar(s.id, { abertaEm: new Date().toISOString() }).catch(() => {});
      })
      .catch(() => {
        if (alive) setSong(null);
      });
    return () => {
      alive = false;
    };
  }, [id]);

  if (song === undefined) return <div className="pagina" aria-busy="true" />;
  if (song === null) {
    return (
      <div className="pagina vazio">
        <p>Música não encontrada.</p>
        <Link to="/" className="botao">
          Voltar para Minhas músicas
        </Link>
      </div>
    );
  }
  return <MusicaAberta key={song.id} song={song} />;
}

function MusicaAberta({ song }: { song: Song }) {
  const {
    basses,
    fontSize,
    setFontSize,
    instrumento,
    setInstrumento,
    acompanhar,
    setAcompanhar,
    velocidade,
    setVelocidade,
    repetir,
    setRepetir,
    esperaRepetir,
    setEsperaRepetir,
  } = useSettings();
  const isMobile = useMediaQuery('(max-width: 899px)');
  const sheet = useMemo(() => parseSheet(song.texto), [song.texto]);

  const [semitones, setSemitones] = useState(wrap(song.transposicao ?? 0));
  const ocorrencias = useMemo(() => chordOccurrences(sheet), [sheet]);
  // Modo Sanfona: as tablaturas do violão ficam escondidas, menos as que a pessoa abrir.
  const esconderTabs = instrumento === 'sanfona';
  const [tabsAbertas, setTabsAbertas] = useState<ReadonlySet<string>>(new Set());
  const escondidas = useMemo(
    () => (esconderTabs ? ocorrenciasEscondidas(sheet, tabsAbertas) : new Set<number>()),
    [esconderTabs, sheet, tabsAbertas],
  );
  // Acorde atual = uma ocorrência na ordem da música (não só o nome). Enquanto ninguém
  // escolheu e a leitura não andou, é o primeiro fora das tablaturas escondidas.
  const [escolhido, setAtual] = useState<number | null>(null);
  const atual = escolhido ?? nextOccurrence(null, ocorrencias.length, escondidas);
  const alternarTab = useCallback(
    (chave: string) => {
      setAtual(atual); // abrir ou fechar a tablatura não troca o acorde do painel
      setTabsAbertas((s) => {
        const novo = new Set(s);
        if (!novo.delete(chave)) novo.add(chave);
        return novo;
      });
    },
    [atual],
  );
  // Muda quando a gaveta do celular deve abrir (clique num acorde, play).
  const [abrirSinal, setAbrirSinal] = useState(0);
  // Última posição de leitura vista: o acorde atual só muda sozinho quando ela muda.
  const ultimaLeitura = useRef<number | null>(null);
  const [rolando, setRolando] = useState(false);

  // Vídeo do YouTube: só liga e desliga a rolagem (play inicia, pause para).
  const [videoAberto, setVideoAberto] = useState(false);
  const [videoMin, setVideoMin] = useState(false);
  // Vídeo carregando (buffering): a rolagem espera sem desligar.
  const [videoEsperando, setVideoEsperando] = useState(false);
  const folhaRef = useRef<HTMLElement>(null);

  // A velocidade é sempre a do controle, com ou sem vídeo. A rolagem roda em
  // requestAnimationFrame mexendo direto no scroll, sem setState por quadro.
  useAutoScroll(
    rolando && !(videoAberto && videoEsperando),
    SCROLL_SPEEDS[velocidade] ?? SCROLL_SPEEDS[2],
    () => setRolando(false),
    repetir ? esperaRepetir * 1000 : null,
  );

  const aoTocarVideo = useCallback((tocando: boolean) => setRolando(tocando), []);

  /** Ocorrência na altura de leitura (1/3 da área visível da tela). */
  const medirLeitura = useCallback((): number | null => {
    const linhas: ChordLinePosition[] = [];
    document.querySelectorAll<HTMLElement>('.cifra [data-count]').forEach((el) => {
      const count = Number(el.dataset.count);
      if (!count) return;
      const r = el.getBoundingClientRect();
      linhas.push({ top: r.top + window.scrollY, height: r.height, first: Number(el.dataset.first), count });
    });
    // Só o player do topo entra na conta. A gaveta fica fora de propósito: a altura
    // dela muda com o acorde, e isso mudaria a altura de leitura (o acorde piscaria).
    const player = document.querySelector('.player-topo');
    const y = readingY(window.scrollY, window.innerHeight, player ? player.getBoundingClientRect().height : 0);
    return occurrenceAt(linhas, y);
  }, []);

  // Opção "Acompanhar acordes sozinho" (desligada por padrão): durante a rolagem,
  // o acorde da altura de leitura vira o atual, conferido no máximo 4 vezes por
  // segundo. Começa mantendo o atual (pode ter sido clicado).
  useEffect(() => {
    if (!rolando || !acompanhar) return;
    ultimaLeitura.current = medirLeitura();
    setAbrirSinal((n) => n + 1);
    const id = window.setInterval(() => {
      const i = medirLeitura();
      if (i !== null && i !== ultimaLeitura.current) {
        ultimaLeitura.current = i;
        setAtual(i);
      }
    }, 250);
    return () => window.clearInterval(id);
  }, [rolando, acompanhar, medirLeitura]);

  // O clique funciona sempre. Acompanhando, o acorde clicado fica como atual
  // até a leitura chegar a outra posição.
  const selecionar = useCallback(
    (i: number) => {
      setAtual(i);
      setAbrirSinal((n) => n + 1);
      if (rolando && acompanhar) ultimaLeitura.current = medirLeitura();
    },
    [rolando, acompanhar, medirLeitura],
  );

  const fecharVideo = useCallback(() => {
    setVideoAberto(false);
    setVideoEsperando(false);
    setRolando(false);
  }, []);

  const originalKey = useMemo(
    () => songOriginalKey(song.tom, sheet.writtenKey, sheet.chords),
    [song.tom, sheet],
  );
  const key = transposeKey(originalKey, semitones);
  const flats = keyUsesFlats(key);

  const display = useCallback(
    (original: string) => transposeChord(original, semitones, flats),
    [semitones, flats],
  );

  const transpor = (delta: number) => {
    const next = wrap(semitones + delta);
    setSemitones(next);
    songRepository.atualizar(song.id, { transposicao: next }).catch(() => {});
  };

  const atualOriginal = atual !== null ? (ocorrencias[atual]?.original ?? null) : null;
  const selectedShown = atualOriginal ? display(atualOriginal) : null;
  const proximo = nextOccurrence(atual, ocorrencias.length, escondidas);
  const proximoShown = proximo !== null ? display(ocorrencias[proximo].original) : null;
  const tomTexto = prettySymbol(formatKey(key));

  return (
    <div
      className={
        'pagina pagina-musica' +
        (isMobile ? ' com-gaveta' : '') +
        (videoAberto ? (isMobile ? ' com-video-topo' : ' com-video-canto') : '') +
        (videoAberto && videoMin ? ' video-min' : '') +
        // Acompanhando os acordes, espaço no fim para a última linha chegar à altura
        // de leitura; com o vídeo aberto fica fixo, para a página não pular a cada pausa.
        (acompanhar && (rolando || videoAberto) ? ' acompanhando' : '')
      }
    >
      <Link to="/" className="voltar">
        <Icon name="chevronLeft" size={18} /> Minhas músicas
      </Link>

      <header className="musica-topo">
        <div>
          <p className="overline">
            {song.estilo}
            {song.estilo && song.artista.trim() && ' · '}
            {song.artista.trim() && <LinkArtista nome={song.artista} />}
          </p>
          <h1 className="title-1">{song.titulo}</h1>
        </div>

        <div className="musica-controles">
          <div className="instrumento" role="group" aria-label="Instrumento">
            <button type="button" aria-pressed={instrumento === 'violao'} onClick={() => setInstrumento('violao')}>
              Violão
            </button>
            <button type="button" aria-pressed={instrumento === 'sanfona'} onClick={() => setInstrumento('sanfona')}>
              Sanfona
            </button>
          </div>

          <div className="grupo" role="group" aria-label="Tom">
            <button type="button" className="botao botao-icone" onClick={() => transpor(-1)} aria-label="Baixar meio tom">
              <Icon name="minus" size={18} />
            </button>
            <span className="grupo-valor" aria-live="polite">
              <span className="grupo-rotulo">Tom</span> <strong>{tomTexto}</strong>
              {semitones !== 0 && (
                <span className="grupo-rotulo">
                  {' '}
                  ({semitones > 0 ? '+' : ''}
                  {semitones})
                </span>
              )}
            </span>
            <button type="button" className="botao botao-icone" onClick={() => transpor(1)} aria-label="Subir meio tom">
              <Icon name="plus" size={18} />
            </button>
          </div>

          {song.youtubeId && (
            <button
              type="button"
              className={'botao' + (videoAberto ? ' is-active' : '')}
              aria-pressed={videoAberto}
              aria-label="Tocar com o vídeo"
              onClick={() => {
                setVideoAberto(true);
                setVideoMin(false);
              }}
            >
              <Icon name="video" size={18} />
              <span className="esconde-celular">Tocar com o vídeo</span>
            </button>
          )}

          <div className="grupo" role="group" aria-label="Tamanho da letra">
            <button
              type="button"
              className="botao botao-icone"
              onClick={() => setFontSize(fontSize - 1)}
              aria-label="Diminuir letra"
            >
              A−
            </button>
            <button
              type="button"
              className="botao botao-icone"
              onClick={() => setFontSize(fontSize + 1)}
              aria-label="Aumentar letra"
            >
              A+
            </button>
          </div>

          <div className="grupo" role="group" aria-label="Rolagem automática">
            <button
              type="button"
              className={'botao' + (rolando ? ' is-active' : '')}
              aria-pressed={rolando}
              aria-label="Rolagem automática"
              onClick={() => setRolando((r) => !r)}
            >
              <Icon name={rolando ? 'pause' : 'play'} size={16} />
              <span className="esconde-celular">Rolagem automática</span>
            </button>
            <label className="velocidade">
              <span className="sr-only">Velocidade da rolagem</span>
              <input
                type="range"
                title="Velocidade da rolagem"
                min={0}
                max={SCROLL_SPEEDS.length - 1}
                value={velocidade}
                onChange={(e) => setVelocidade(Number(e.target.value))}
              />
            </label>
          </div>

          <div className="grupo-repetir">
            <label className="opcao">
              <input type="checkbox" checked={repetir} onChange={(e) => setRepetir(e.target.checked)} />
              Repetir ao chegar no fim
            </label>
            {repetir && (
              <select
                className="campo"
                aria-label="Espera antes de repetir"
                value={esperaRepetir}
                onChange={(e) => setEsperaRepetir(lerEspera(e.target.value))}
              >
                {ESPERAS_REPETIR.map((s) => (
                  <option key={s} value={s}>
                    após {s} s
                  </option>
                ))}
              </select>
            )}
          </div>

          <label className="opcao">
            <input type="checkbox" checked={acompanhar} onChange={(e) => setAcompanhar(e.target.checked)} />
            Acompanhar acordes sozinho
          </label>

          {semitones !== 0 && (
            <button type="button" className="botao" onClick={() => transpor(-semitones)}>
              Tom original ({prettySymbol(formatKey(originalKey))})
            </button>
          )}

          <Link to={`/musica/${song.id}/editar`} className="botao botao-primario">
            <Icon name="pencil" size={16} />
            Editar cifra
          </Link>
        </div>
      </header>

      <div className="musica-grade">
        <article className="card folha" aria-label="Cifra" ref={folhaRef}>
          {sheet.chords.length > 0 && (
            <div className="acordes-musica">
              <span className="acordes-musica-rotulo">Acordes desta música</span>
              <div className="chips">
                {sheet.chords.map((c) => (
                  <button
                    key={c}
                    type="button"
                    className={'chip-acorde' + (c === atualOriginal ? ' is-selected' : '')}
                    aria-pressed={c === atualOriginal}
                    aria-label={`Acorde ${display(c)}`}
                    onClick={() => {
                      const fora = ocorrencias.findIndex((o, i) => o.original === c && !escondidas.has(i));
                      selecionar(fora >= 0 ? fora : ocorrencias.findIndex((o) => o.original === c));
                    }}
                  >
                    {prettySymbol(display(c))}
                  </button>
                ))}
              </div>
            </div>
          )}
          <p className="cifra-dica">Toque num acorde ou aperte play: o painel acompanha a música.</p>
          <AreaComCartao instrumento={instrumento} basses={basses}>
            <Cifra
              sheet={sheet}
              display={display}
              atual={atual}
              onSelect={selecionar}
              esconderTabs={esconderTabs}
              tabsAbertas={tabsAbertas}
              onAlternarTab={alternarTab}
              lerEscondidos={escondidas.size === 0}
            />
          </AreaComCartao>
        </article>

        {selectedShown && !isMobile && (
          <aside className="musica-lateral" aria-label="Acorde selecionado">
            <PainelAcorde
              symbol={selectedShown}
              next={proximoShown}
              basses={basses}
              instrumento={instrumento}
              variant="lateral"
            />
          </aside>
        )}
      </div>

      {selectedShown && isMobile && (
        <PainelAcorde
          symbol={selectedShown}
          next={proximoShown}
          basses={basses}
          instrumento={instrumento}
          variant="gaveta"
          abrirSinal={abrirSinal}
        />
      )}

      {videoAberto && song.youtubeId && (
        <PlayerVideo
          videoId={song.youtubeId}
          variant={isMobile ? 'topo' : 'canto'}
          minimized={videoMin}
          onToggleMinimized={() => setVideoMin((m) => !m)}
          onClose={fecharVideo}
          onPlayingChange={aoTocarVideo}
          onWaitingChange={setVideoEsperando}
        />
      )}
    </div>
  );
}
