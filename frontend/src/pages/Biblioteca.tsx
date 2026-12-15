/** Biblioteca de músicas (RF10): busca por nome ou artista, filtro por estilo e favoritas. */
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { songRepository, type Song } from '../storage/songRepository';
import { relativeDay } from '../app/hooks';
import { formatKey, parseKey, transposeKey } from '../music/transpose';
import { prettySymbol } from '../music/chords';

const FAVORITAS = '__favoritas__';
const TODAS = '';

function saudacao(): string {
  const h = new Date().getHours();
  if (h < 5) return 'Boa noite';
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

function normalize(s: string): string {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

function currentKey(song: Song): string {
  const key = parseKey(song.tom);
  if (!key) return song.tom || '?';
  return prettySymbol(formatKey(transposeKey(key, song.transposicao)));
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
    const q = normalize(busca.trim());
    return (songs ?? []).filter((s) => {
      if (filtro === FAVORITAS && !s.favorita) return false;
      if (filtro && filtro !== FAVORITAS && s.estilo !== filtro) return false;
      if (q && !normalize(`${s.titulo} ${s.artista}`).includes(q)) return false;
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
            <li key={s.id} className="card card-musica">
              <div className="card-musica-topo">
                <span className="tom-badge" aria-label={`Tom ${currentKey(s)}`}>
                  {currentKey(s)}
                </span>
                <div className="card-musica-textos">
                  <Link to={`/musica/${s.id}`} className="card-musica-link">
                    {s.titulo}
                  </Link>
                  <span className="card-musica-artista">{s.artista || 'Artista desconhecido'}</span>
                </div>
                <button
                  type="button"
                  className={'botao-coracao' + (s.favorita ? ' is-on' : '')}
                  aria-pressed={s.favorita}
                  aria-label={s.favorita ? `Tirar ${s.titulo} das favoritas` : `Favoritar ${s.titulo}`}
                  onClick={() => toggleFavorita(s)}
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
          ))}
        </ul>
      </section>
    </div>
  );
}
