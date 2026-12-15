/** Biblioteca de músicas (RF10): busca por nome ou artista, filtro por estilo e favoritas. */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { normalizarNome } from '../app/artista';
import { CardMusica } from '../components/CardMusica';
import { Icon } from '../components/Icon';
import { songRepository, type Song } from '../storage/songRepository';

const FAVORITAS = '__favoritas__';
const TODAS = '';

function saudacao(): string {
  const h = new Date().getHours();
  if (h < 5) return 'Boa noite';
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function Biblioteca() {
  const [songs, setSongs] = useState<Song[] | null>(null);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState(TODAS);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    songRepository
      .listar()
      .then(setSongs)
      .catch((e: Error) => setErro(e.message));
  }, []);

  const estilos = useMemo(
    () => [...new Set((songs ?? []).map((s) => s.estilo).filter(Boolean))].sort(),
    [songs],
  );

  const visiveis = useMemo(() => {
    const q = normalizarNome(busca);
    return (songs ?? []).filter((s) => {
      if (filtro === FAVORITAS && !s.favorita) return false;
      if (filtro && filtro !== FAVORITAS && s.estilo !== filtro) return false;
      if (q && !normalizarNome(`${s.titulo} ${s.artista}`).includes(q)) return false;
      return true;
    });
  }, [songs, busca, filtro]);

  const toggleFavorita = async (song: Song) => {
    try {
      const atualizada = await songRepository.atualizar(song.id, { favorita: !song.favorita });
      setSongs((list) => list?.map((s) => (s.id === song.id ? atualizada : s)) ?? null);
    } catch (e) {
      setErro((e as Error).message);
    }
  };

  const favoritas = songs?.filter((s) => s.favorita).length ?? 0;

  return (
    <div className="pagina">
      <section className="boas-vindas">
        <div>
          <p className="overline">{saudacao()}</p>
          <h1 className="boas-vindas-titulo">Suas cifras de violão e sanfona, num lugar só</h1>
          <p className="boas-vindas-texto">
            Cole uma cifra e veja na hora os acordes do violão e os baixos da sanfona.
          </p>
        </div>
        <div className="boas-vindas-numeros">
          <div className="numero">
            <strong>{songs?.length ?? 0}</strong>
            <span>{songs?.length === 1 ? 'música salva' : 'músicas salvas'}</span>
          </div>
          <div className="numero">
            <strong>{favoritas}</strong>
            <span>{favoritas === 1 ? 'favorita' : 'favoritas'}</span>
          </div>
        </div>
      </section>

      <section aria-labelledby="titulo-lista">
        <div className="lista-topo">
          <h2 id="titulo-lista" className="title-2">
            Minhas músicas
          </h2>
          <label className="busca">
            <Icon name="search" size={18} />
            <span className="sr-only">Buscar música ou artista</span>
            <input
              type="search"
              className="campo"
              placeholder="Buscar música ou artista"
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
            />
          </label>
        </div>

        <div className="filtros" role="group" aria-label="Filtrar músicas">
          {[{ v: TODAS, t: 'Todas' }, ...estilos.map((e) => ({ v: e, t: e })), { v: FAVORITAS, t: 'Favoritas' }].map(
            (f) => (
              <button
                key={f.v || 'todas'}
                type="button"
                className={'pilula' + (filtro === f.v ? ' is-active' : '')}
                aria-pressed={filtro === f.v}
                onClick={() => setFiltro(f.v)}
              >
                {f.t}
              </button>
            ),
          )}
        </div>

        {erro && (
          <p className="erro" role="alert">
            {erro}
          </p>
        )}

        {songs !== null && visiveis.length === 0 && (
          <div className="vazio">
            {songs.length === 0 ? (
              <>
                <p>Nenhuma música salva ainda.</p>
                <Link to="/nova" className="botao botao-primario">
                  <Icon name="plus" size={18} /> Adicionar a primeira
                </Link>
              </>
            ) : (
              <p>Nenhuma música encontrada com esse filtro.</p>
            )}
          </div>
        )}

        <ul className="grade-musicas">
          {visiveis.map((s) => (
            <CardMusica key={s.id} song={s} onFavoritar={() => toggleFavorita(s)} />
          ))}
        </ul>
      </section>
    </div>
  );
}
