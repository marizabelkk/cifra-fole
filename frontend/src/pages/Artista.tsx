/** Músicas salvas de um artista (/artista/:nome), nos mesmos cards da biblioteca. */
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { musicasDoArtista, nomeDoArtista } from '../app/artista';
import { CardMusica } from '../components/CardMusica';
import { Icon } from '../components/Icon';
import { songRepository, type Song } from '../storage/songRepository';

export function Artista() {
  const { nome = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const [songs, setSongs] = useState<Song[] | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    songRepository
      .listar()
      .then((lista) => {
        if (vivo) setSongs(lista);
      })
      .catch((e: Error) => {
        if (vivo) setErro(e.message);
      });
    return () => {
      vivo = false;
    };
  }, []);

  const doArtista = useMemo(() => musicasDoArtista(songs ?? [], nome), [songs, nome]);
  const titulo = nomeDoArtista(doArtista, nome);
  const total = doArtista.length;

  // Página aberta direto pelo endereço: não há para onde voltar dentro do site.
  const voltar = () => (location.key === 'default' ? navigate('/') : navigate(-1));

  const toggleFavorita = async (song: Song) => {
    try {
      const atualizada = await songRepository.atualizar(song.id, { favorita: !song.favorita });
      setSongs((list) => list?.map((s) => (s.id === song.id ? atualizada : s)) ?? null);
      setErro(null);
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  return (
    <div className="pagina" aria-busy={songs === null && !erro}>
      <button type="button" className="voltar voltar-botao" onClick={voltar}>
        <Icon name="chevronLeft" size={18} /> Voltar
      </button>

      <header>
        <p className="overline">Artista</p>
        <h1 className="title-1">{titulo}</h1>
        {total > 0 && (
          <p className="muted">
            {total} {total === 1 ? 'música' : 'músicas'} de {titulo}
          </p>
        )}
      </header>

      {erro && (
        <p className="erro" role="alert">
          {erro}
        </p>
      )}

      {songs !== null && total === 0 && (
        <div className="vazio">
          <p>Nenhuma música salva de {titulo}.</p>
          <Link to="/" className="botao">
            Ver minhas músicas
          </Link>
        </div>
      )}

      <ul className="grade-musicas">
        {doArtista.map((s) => (
          <CardMusica key={s.id} song={s} onFavoritar={() => toggleFavorita(s)} />
        ))}
      </ul>
    </div>
  );
}
