/**
 * Player do YouTube flutuante.
 * Computador: card no canto inferior direito. Celular: faixa fixa no topo.
 * Só avisa a tela da música quando o vídeo toca ou pausa (liga e desliga a rolagem).
 * Não lê o tempo do vídeo: a velocidade da rolagem é a do controle manual.
 */
import { useEffect, useRef, useState } from 'react';
import {
  loadYoutubeApi,
  YT_NOCOOKIE_HOST,
  YT_STATE,
  youtubeErrorMessage,
  type YTPlayer,
} from '../video/youtubeApi';
import { youtubeWatchUrl } from '../video/youtubeId';
import { Icon } from './Icon';

interface Props {
  videoId: string;
  variant: 'canto' | 'topo';
  minimized: boolean;
  onToggleMinimized: () => void;
  onClose: () => void;
  onPlayingChange: (playing: boolean) => void;
  /** O vídeo parou para carregar (buffering): a rolagem espera, mas não é pausa. */
  onWaitingChange: (waiting: boolean) => void;
}

export function PlayerVideo({
  videoId,
  variant,
  minimized,
  onToggleMinimized,
  onClose,
  onPlayingChange,
  onWaitingChange,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const [status, setStatus] = useState<'carregando' | 'pronto' | 'erro'>('carregando');
  const [erro, setErro] = useState<string | null>(null);
  const [tocando, setTocando] = useState(false);

  // Callbacks mais recentes, sem recriar o player.
  const cb = useRef({ onPlayingChange, onWaitingChange });
  cb.current = { onPlayingChange, onWaitingChange };

  useEffect(() => {
    let cancelled = false;
    const setPlaying = (v: boolean) => {
      setTocando(v);
      cb.current.onPlayingChange(v);
    };

    loadYoutubeApi()
      .then((YT) => {
        if (cancelled || !hostRef.current) return;
        // O player substitui este elemento por um <iframe>.
        const target = document.createElement('div');
        hostRef.current.appendChild(target);
        playerRef.current = new YT.Player(target, {
          videoId,
          host: YT_NOCOOKIE_HOST,
          width: '100%',
          height: '100%',
          playerVars: { playsinline: 1, rel: 0, modestbranding: 1 },
          events: {
            onReady: () => {
              if (!cancelled) setStatus('pronto');
            },
            onStateChange: ({ data }) => {
              if (cancelled) return;
              if (data === YT_STATE.PLAYING) {
                cb.current.onWaitingChange(false);
                setPlaying(true);
              } else if (data === YT_STATE.BUFFERING) {
                // Carregando: não desliga a rolagem (isso fazia a página pular), só espera.
                cb.current.onWaitingChange(true);
              } else if (data === YT_STATE.PAUSED || data === YT_STATE.ENDED) {
                cb.current.onWaitingChange(false);
                setPlaying(false);
              }
            },
            onError: ({ data }) => {
              if (cancelled) return;
              setStatus('erro');
              setErro(youtubeErrorMessage(data));
              setPlaying(false);
            },
          },
        });
      })
      .catch(() => {
        if (cancelled) return;
        setStatus('erro');
        setErro(youtubeErrorMessage('load'));
      });

    return () => {
      cancelled = true;
      try {
        playerRef.current?.destroy();
      } catch {
        /* player já destruído */
      }
      playerRef.current = null;
      cb.current.onWaitingChange(false);
      cb.current.onPlayingChange(false);
    };
  }, [videoId]);

  const alternarPlay = () => {
    const p = playerRef.current;
    if (!p) return;
    if (tocando) p.pauseVideo();
    else p.playVideo();
  };

  return (
    <aside
      className={`player-video player-${variant}` + (minimized ? ' is-min' : '')}
      aria-label="Vídeo do YouTube"
    >
      <div className="player-barra">
        <span className="player-titulo">
          <Icon name="video" size={16} />
          {status === 'erro' ? 'Vídeo indisponível' : tocando ? 'Tocando com o vídeo' : 'Vídeo'}
        </span>
        <div className="player-acoes">
          {minimized && status === 'pronto' && (
            <button
              type="button"
              className="player-botao"
              onClick={alternarPlay}
              aria-label={tocando ? 'Pausar vídeo' : 'Tocar vídeo'}
            >
              <Icon name={tocando ? 'pause' : 'play'} size={16} />
            </button>
          )}
          <button
            type="button"
            className="player-botao"
            onClick={onToggleMinimized}
            aria-label={minimized ? 'Mostrar vídeo' : 'Minimizar vídeo'}
            aria-expanded={!minimized}
          >
            <Icon
              name={(variant === 'topo') === minimized ? 'chevronDown' : 'chevronUp'}
              size={18}
            />
          </button>
          <button type="button" className="player-botao" onClick={onClose} aria-label="Fechar vídeo">
            <Icon name="x" size={18} />
          </button>
        </div>
      </div>

      {/* O iframe fica sempre montado e visível para o navegador (minimizar só
          encolhe a área: com display:none o iPhone pode pausar o vídeo). */}
      <div className={'player-corpo' + (minimized && status !== 'erro' ? ' is-recolhido' : '')}>
        <div className="player-tela" ref={hostRef} hidden={status === 'erro'}>
          {status === 'carregando' && <span className="player-carregando">Carregando vídeo…</span>}
        </div>
        {status === 'erro' && (
          <div className="player-erro" role="alert">
            <p>{erro}</p>
            <a className="botao botao-primario" href={youtubeWatchUrl(videoId)} target="_blank" rel="noopener noreferrer">
              <Icon name="external" size={16} /> Abrir no YouTube
            </a>
          </div>
        )}
      </div>
    </aside>
  );
}
