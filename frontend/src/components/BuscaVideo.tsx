/**
 * Sugestões de vídeo ao adicionar ou editar uma música. Com login, busca pela API e mostra até
 * 5 cards: tocar no card escolhe o vídeo, e o play abre a prévia no player. Sem login, abre a
 * busca no site do YouTube.
 */
import { useState, type ReactNode } from 'react';
import { useMediaQuery } from '../app/hooks';
import { ApiError } from '../storage/api';
import { useUsuario } from '../storage/sessao';
import { buscarVideos, consultaDaMusica, youtubeSearchUrl, type VideoSugerido } from '../video/buscaYoutube';
import { Icon } from './Icon';
import { PlayerVideo } from './PlayerVideo';

interface Props {
  titulo: string;
  artista: string;
  /** Vídeo que está no campo agora. */
  escolhido: string | null;
  onEscolher: (youtubeId: string) => void;
  /** O campo do link; o botão fica ao lado dele. */
  children: ReactNode;
  /** Dica ou erro do campo, logo abaixo. */
  ajuda: ReactNode;
}

type Estado =
  | { tipo: 'parado' }
  | { tipo: 'carregando' }
  | { tipo: 'pronto'; videos: VideoSugerido[] }
  | { tipo: 'erro'; mensagem: string };

const ignorar = () => {};

export function BuscaVideo({ titulo, artista, escolhido, onEscolher, children, ajuda }: Props) {
  const logado = useUsuario() !== null;
  const celular = useMediaQuery('(max-width: 899px)');
  const [estado, setEstado] = useState<Estado>({ tipo: 'parado' });
  const [previa, setPrevia] = useState<string | null>(null);
  const [minimizado, setMinimizado] = useState(false);
  const consulta = consultaDaMusica(titulo, artista);
  const carregando = estado.tipo === 'carregando';

  const buscar = async () => {
    setPrevia(null);
    setEstado({ tipo: 'carregando' });
    try {
      setEstado({ tipo: 'pronto', videos: await buscarVideos(consulta) });
    } catch (e) {
      const mensagem = e instanceof ApiError ? e.message : 'Não foi possível buscar vídeos agora.';
      setEstado({ tipo: 'erro', mensagem });
    }
  };

  const dica = !consulta
    ? 'Preencha o nome da música para procurar o vídeo.'
    : !artista.trim()
      ? 'Preencha também o artista para achar o vídeo certo.'
      : null;

  return (
    <div className="busca-video">
      <div className="busca-video-acao">
        {children}
        {logado ? (
          <button type="button" className="botao" onClick={buscar} disabled={!consulta || carregando}>
            <Icon name="search" size={18} /> {carregando ? 'Buscando…' : 'Buscar vídeo'}
          </button>
        ) : consulta ? (
          <a className="botao" href={youtubeSearchUrl(consulta)} target="_blank" rel="noopener noreferrer">
            <Icon name="external" size={18} /> Procurar no YouTube
            <span className="sr-only"> (abre em nova aba)</span>
          </a>
        ) : (
          <button type="button" className="botao" disabled>
            <Icon name="external" size={18} /> Procurar no YouTube
          </button>
        )}
      </div>
      {ajuda}
      {dica && <p className="dica">{dica}</p>}

      <div role="status">
        {carregando && <p className="dica">Procurando vídeos no YouTube…</p>}
        {estado.tipo === 'pronto' && (
          <p className="dica">
            {estado.videos.length === 0
              ? 'Nenhum vídeo encontrado. Confira o nome e o artista, ou cole o link.'
              : 'Resultados do YouTube. Toque num vídeo para usar na música.'}
          </p>
        )}
      </div>
      {estado.tipo === 'erro' && (
        <p className="erro-campo" role="alert">
          {estado.mensagem}
        </p>
      )}

      {estado.tipo === 'pronto' && estado.videos.length > 0 && (
        <ul className="videos" aria-label="Vídeos encontrados">
          {estado.videos.map((v) => (
            <li key={v.youtubeId} className={'video-card' + (v.youtubeId === escolhido ? ' is-active' : '')}>
              <button
                type="button"
                className="video-escolher"
                aria-pressed={v.youtubeId === escolhido}
                onClick={() => onEscolher(v.youtubeId)}
              >
                <span className="video-miniatura">
                  {v.miniatura ? <img src={v.miniatura} alt="" loading="lazy" /> : <Icon name="video" />}
                  {v.duracao && (
                    <span className="video-duracao">
                      <span className="sr-only">Duração </span>
                      {v.duracao}
                    </span>
                  )}
                </span>
                <span className="video-textos">
                  <span className="video-titulo">{v.titulo}</span>
                  <span className="video-canal">{v.canal}</span>
                </span>
                {v.youtubeId === escolhido && <Icon name="check" size={18} />}
              </button>
              <button
                type="button"
                className="botao botao-icone"
                aria-label={`Ver prévia de ${v.titulo}`}
                onClick={() => {
                  setMinimizado(false);
                  setPrevia(v.youtubeId);
                }}
              >
                <Icon name="play" size={16} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {previa && (
        <PlayerVideo
          key={previa}
          videoId={previa}
          variant={celular ? 'topo' : 'canto'}
          minimized={minimizado}
          onToggleMinimized={() => setMinimizado((m) => !m)}
          onClose={() => setPrevia(null)}
          onPlayingChange={ignorar}
          onWaitingChange={ignorar}
        />
      )}
    </div>
  );
}
