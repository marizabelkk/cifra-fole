/** Card de uma música salva, usado na biblioteca e na página do artista. */
import { Link } from 'react-router-dom';
import { relativeDay } from '../app/hooks';
import { prettySymbol } from '../music/chords';
import { formatKey, parseKey, transposeKey } from '../music/transpose';
import type { Song } from '../storage/songRepository';
import { Icon } from './Icon';
import { LinkArtista } from './LinkArtista';

function currentKey(song: Song): string {
  const key = parseKey(song.tom);
  if (!key) return song.tom || '?';
  return prettySymbol(formatKey(transposeKey(key, song.transposicao)));
}

export function CardMusica({ song: s, onFavoritar }: { song: Song; onFavoritar: () => void }) {
  return (
    <li className="card card-musica">
      <div className="card-musica-topo">
        <span className="tom-badge" aria-label={`Tom ${currentKey(s)}`}>
          {currentKey(s)}
        </span>
        <div className="card-musica-textos">
          <Link to={`/musica/${s.id}`} className="card-musica-link">
            {s.titulo}
          </Link>
          {s.artista.trim() ? (
            <LinkArtista nome={s.artista} className="card-musica-artista" />
          ) : (
            <span className="card-musica-artista">Artista desconhecido</span>
          )}
        </div>
        <button
          type="button"
          className={'botao-coracao' + (s.favorita ? ' is-on' : '')}
          aria-pressed={s.favorita}
          aria-label={s.favorita ? `Tirar ${s.titulo} das favoritas` : `Favoritar ${s.titulo}`}
          onClick={onFavoritar}
        >
          <Icon name="heart" filled={s.favorita} />
        </button>
      </div>
      <div className="card-musica-rodape">
        <span className="chips">
          {s.estilo && <span className="chip chip-forte">{s.estilo}</span>}
          <span className="chip">Violão</span>
          <span className="chip">Sanfona</span>
        </span>
        <span className="card-musica-data">
          {s.abertaEm ? relativeDay(s.abertaEm, 'Aberta') : relativeDay(s.criadoEm, 'Adicionada')}
        </span>
      </div>
    </li>
  );
}
