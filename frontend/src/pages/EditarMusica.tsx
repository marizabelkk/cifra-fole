/**
 * Colar ou editar uma cifra, com prévia do que foi reconhecido (RF01, RF02, RF03, RF11).
 *
 * Enquanto a pessoa digita, um rascunho fica no aparelho. Se a sessão cair ao salvar (ou a
 * aba fechar), o texto volta ao abrir a tela de novo, depois de entrar.
 */
import { useDeferredValue, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BuscaVideo } from '../components/BuscaVideo';
import { Icon } from '../components/Icon';
import { lyricLineCount, parseSheet } from '../music/parser';
import { prettySymbol } from '../music/chords';
import { detectKey, formatKey } from '../music/transpose';
import { ESTILOS, songRepository, type Song } from '../storage/songRepository';
import { parseYoutubeField, youtubeShortUrl } from '../video/youtubeId';

const TONS = [
  'C', 'C#', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B',
  'Cm', 'C#m', 'Dm', 'D#m', 'Ebm', 'Em', 'Fm', 'F#m', 'Gm', 'G#m', 'Am', 'Bbm', 'Bm',
];
const TOM_AUTO = '';

interface Campos {
  titulo: string;
  artista: string;
  estilo: string;
  tom: string;
  texto: string;
  youtube: string;
}

const chaveRascunho = (id: string | undefined) => `cifrafole:rascunho:${id ?? 'nova'}`;

function camposDe(s: Song | null): Campos {
  return {
    titulo: s?.titulo ?? '',
    artista: s?.artista ?? '',
    estilo: s?.estilo || ESTILOS[0],
    tom: s?.tom ?? TOM_AUTO,
    texto: s?.texto ?? '',
    youtube: s?.youtubeId ? youtubeShortUrl(s.youtubeId) : '',
  };
}

function lerRascunho(id: string | undefined): Campos | null {
  try {
    const r = JSON.parse(localStorage.getItem(chaveRascunho(id)) ?? 'null') as Partial<Campos> | null;
    if (!r || typeof r !== 'object') return null;
    const s = (v: unknown) => (typeof v === 'string' ? v : '');
    return {
      titulo: s(r.titulo),
      artista: s(r.artista),
      estilo: s(r.estilo) || ESTILOS[0],
      tom: s(r.tom),
      texto: s(r.texto),
      youtube: s(r.youtube),
    };
  } catch {
    return null;
  }
}

function apagarRascunho(id: string | undefined) {
  localStorage.removeItem(chaveRascunho(id));
}

export function EditarMusica() {
  const { id } = useParams();
  const editando = Boolean(id);
  const navigate = useNavigate();

  const [original, setOriginal] = useState<Song | null>(null);
  const [titulo, setTitulo] = useState('');
  const [artista, setArtista] = useState('');
  const [estilo, setEstilo] = useState(ESTILOS[0]);
  const [tom, setTom] = useState(TOM_AUTO);
  const [texto, setTexto] = useState('');
  const [youtube, setYoutube] = useState('');
  const [youtubeTocado, setYoutubeTocado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(editando);
  const [salvando, setSalvando] = useState(false);
  /** Já preencheu os campos (com a música e o rascunho): pode guardar rascunho. */
  const [pronto, setPronto] = useState(false);
  const [restaurado, setRestaurado] = useState(false);

  const preencher = (c: Campos) => {
    setTitulo(c.titulo);
    setArtista(c.artista);
    setEstilo(c.estilo);
    setTom(c.tom);
    setTexto(c.texto);
    setYoutube(c.youtube);
  };

  useEffect(() => {
    let vivo = true;
    const aplicarRascunho = (base: Song | null) => {
      const r = lerRascunho(id);
      if (r && JSON.stringify(r) !== JSON.stringify(camposDe(base))) {
        preencher(r);
        setRestaurado(true);
      }
      setPronto(true);
    };
    if (!id) {
      aplicarRascunho(null);
      return;
    }
    songRepository
      .buscar(id)
      .then((s) => {
        if (!vivo) return;
        setCarregando(false);
        if (!s) return;
        setOriginal(s);
        preencher(camposDe(s));
        aplicarRascunho(s);
      })
      .catch((e: Error) => {
        if (!vivo) return;
        setCarregando(false);
        setErro(e.message);
      });
    return () => {
      vivo = false;
    };
  }, [id]);

  // Rascunho: guarda o que mudou em relação à música salva (ou ao formulário vazio).
  useEffect(() => {
    if (!pronto) return;
    const atual: Campos = { titulo, artista, estilo, tom, texto, youtube };
    if (JSON.stringify(atual) === JSON.stringify(camposDe(original))) apagarRascunho(id);
    else localStorage.setItem(chaveRascunho(id), JSON.stringify(atual));
  }, [pronto, id, original, titulo, artista, estilo, tom, texto, youtube]);

  const descartarRascunho = () => {
    apagarRascunho(id);
    preencher(camposDe(original));
    setRestaurado(false);
  };

  const textoAdiado = useDeferredValue(texto);
  const sheet = useMemo(() => parseSheet(textoAdiado), [textoAdiado]);
  const tomProvavel = useMemo(() => {
    if (sheet.writtenKey) return sheet.writtenKey;
    const k = detectKey(sheet.chords);
    return k ? formatKey(k) : null;
  }, [sheet]);
  const tomFinal = tom || tomProvavel || 'C';
  const video = parseYoutubeField(youtube);
  const erroVideo = youtubeTocado && !video.ok ? video.error : null;

  const salvar = async (e: FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) return setErro('Dê um nome para a música.');
    const limpo = parseSheet(texto);
    if (limpo.chords.length === 0) return setErro('Não encontramos nenhum acorde. Confira se colou a cifra inteira.');
    if (!video.ok) {
      setYoutubeTocado(true);
      document.getElementById('campo-youtube')?.focus();
      return setErro('Confira o link do YouTube.');
    }
    setErro(null);
    setSalvando(true);
    const dados = {
      titulo: titulo.trim(),
      artista: artista.trim(),
      estilo,
      tom: tomFinal,
      texto: limpo.text,
      youtubeId: video.id,
    };
    try {
      const song =
        editando && original
          ? await songRepository.atualizar(original.id, {
              ...dados,
              // Se o tom original mudou, a transposição salva perde o sentido.
              ...(dados.tom !== original.tom ? { transposicao: 0 } : {}),
            })
          : await songRepository.criar(dados);
      apagarRascunho(id);
      navigate(`/musica/${song.id}`);
    } catch (err) {
      // O rascunho continua guardado (inclusive se a sessão caiu e o app foi para /entrar).
      setErro((err as Error).message);
      setSalvando(false);
    }
  };

  const apagar = async () => {
    if (!original) return;
    if (!window.confirm(`Apagar "${original.titulo}"? Não dá para desfazer.`)) return;
    try {
      await songRepository.apagar(original.id);
      apagarRascunho(id);
      navigate('/');
    } catch (err) {
      setErro((err as Error).message);
    }
  };

  if (carregando) return <div className="pagina" aria-busy="true" />;
  if (editando && !original) {
    return (
      <div className="pagina vazio">
        <p>{erro ?? 'Música não encontrada.'}</p>
        <Link to="/" className="botao">
          Voltar
        </Link>
      </div>
    );
  }

  const reconhecida = sheet.chords.length > 0;

  return (
    <div className="pagina">
      <Link
        to={editando && original ? `/musica/${original.id}` : '/'}
        className="voltar"
        onClick={() => apagarRascunho(id)}
      >
        <Icon name="chevronLeft" size={18} /> Cancelar
      </Link>
      <h1 className="title-1">{editando ? 'Editar música' : 'Adicionar música'}</h1>
      <p className="subtitulo">
        Copie a cifra do site que você usa e cole aqui. A gente separa os acordes e monta o violão e a sanfona.
      </p>

      {restaurado && (
        <p className="aviso-rascunho" role="status">
          <Icon name="info" size={18} />
          <span>Recuperamos o que você estava escrevendo e ainda não foi salvo.</span>
          <button type="button" className="link-botao" onClick={descartarRascunho}>
            Descartar
          </button>
        </p>
      )}

      <form className="editar-grade" onSubmit={salvar} noValidate>
        <div className="card">
          <div className="abas" role="tablist" aria-label="Como adicionar">
            <button type="button" role="tab" aria-selected="true" className="aba is-active">
              Colar texto
            </button>
            <button type="button" role="tab" aria-selected="false" className="aba" disabled>
              Enviar print <span className="selo">em breve</span>
            </button>
          </div>

          <div className="campos-linha">
            <label className="campo-grupo">
              <span className="rotulo">Nome da música</span>
              <input className="campo" value={titulo} onChange={(e) => setTitulo(e.target.value)} required />
            </label>
            <label className="campo-grupo">
              <span className="rotulo">Artista</span>
              <input className="campo" value={artista} onChange={(e) => setArtista(e.target.value)} />
            </label>
          </div>

          <label className="campo-grupo">
            <span className="rotulo">Cifra</span>
            <textarea
              className="campo campo-cifra"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              spellCheck={false}
              autoCapitalize="off"
              autoCorrect="off"
              rows={20}
              placeholder={'[Intro] C  G  Am  F\n\n[Primeira Parte]\nC           G\nLetra da música...'}
            />
          </label>
          <p className="dica">Dica: no site da cifra, selecione do título até o fim, copie e cole aqui.</p>

          <div className="campo-grupo">
            <label className="rotulo" htmlFor="campo-youtube">
              Link do YouTube <span className="opcional">(opcional)</span>
            </label>
            <BuscaVideo
              titulo={titulo}
              artista={artista}
              escolhido={video.ok ? video.id : null}
              onEscolher={(youtubeId) => setYoutube(youtubeShortUrl(youtubeId))}
              ajuda={
                erroVideo ? (
                  <p id="erro-youtube" className="erro-campo" role="alert">
                    {erroVideo}
                  </p>
                ) : (
                  <p id="dica-youtube" className="dica">
                    Para tocar junto com o vídeo. Aceita links de youtube.com, youtu.be e Shorts.
                  </p>
                )
              }
            >
              <input
                id="campo-youtube"
                className={'campo' + (erroVideo ? ' campo-erro' : '')}
                type="url"
                inputMode="url"
                autoComplete="off"
                placeholder="https://youtu.be/…"
                value={youtube}
                onChange={(e) => setYoutube(e.target.value)}
                onBlur={() => setYoutubeTocado(true)}
                aria-invalid={erroVideo ? true : undefined}
                aria-describedby={erroVideo ? 'erro-youtube' : 'dica-youtube'}
              />
            </BuscaVideo>
          </div>
        </div>

        <div className="editar-lateral">
          <section className="card" aria-live="polite" aria-labelledby="titulo-previa">
            <h2 id="titulo-previa" className="previa-titulo title-3">
              <span className={'previa-icone' + (reconhecida ? ' is-ok' : '')} aria-hidden="true">
                <Icon name={reconhecida ? 'check' : 'info'} size={18} />
              </span>
              {reconhecida ? 'Cifra reconhecida' : 'Cole a cifra para ver a prévia'}
            </h2>
            {reconhecida && (
              <>
                <div className="previa-numeros">
                  <div className="numero-claro">
                    <strong>{sheet.sections.filter((s) => s.label).length}</strong>
                    <span>partes</span>
                  </div>
                  <div className="numero-claro">
                    <strong>{sheet.chords.length}</strong>
                    <span>acordes</span>
                  </div>
                  <div className="numero-claro">
                    <strong>{tomProvavel ? prettySymbol(tomProvavel) : '?'}</strong>
                    <span>tom provável</span>
                  </div>
                </div>
                <p className="rotulo">Acordes encontrados</p>
                <div className="chips">
                  {sheet.chords.map((c) => (
                    <span key={c} className="chip-acorde chip-acorde-estatico">
                      {prettySymbol(c)}
                    </span>
                  ))}
                </div>
                <p className="rotulo">Partes</p>
                <ul className="previa-partes">
                  {sheet.sections.map((s, i) => {
                    const n = lyricLineCount(s);
                    return (
                      <li key={i}>
                        <span>{s.label ?? 'Sem título'}</span>
                        <span className="muted">{n === 0 ? 'só acordes' : `${n} ${n === 1 ? 'linha' : 'linhas'}`}</span>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>

          {sheet.cleaned > 0 && (
            <p className="aviso-limpeza">
              <Icon name="info" size={18} />
              Limpamos {sheet.cleaned} {sheet.cleaned === 1 ? 'caractere invisível' : 'caracteres invisíveis'} que
              vieram junto com o texto copiado.
            </p>
          )}

          <div className="campos-linha">
            <label className="campo-grupo">
              <span className="rotulo">Estilo</span>
              <select className="campo" value={estilo} onChange={(e) => setEstilo(e.target.value)}>
                {ESTILOS.map((e) => (
                  <option key={e}>{e}</option>
                ))}
              </select>
            </label>
            <label className="campo-grupo">
              <span className="rotulo">Tom</span>
              <select className="campo" value={tom} onChange={(e) => setTom(e.target.value)}>
                <option value={TOM_AUTO}>Automático ({tomProvavel ? prettySymbol(tomProvavel) : 'C'})</option>
                {TONS.map((t) => (
                  <option key={t} value={t}>
                    {prettySymbol(t)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {erro && (
            <p className="erro" role="alert">
              {erro}
            </p>
          )}

          <button type="submit" className="botao botao-primario botao-grande" disabled={salvando}>
            {salvando ? 'Salvando…' : editando ? 'Salvar alterações' : 'Salvar e abrir música'}
          </button>
          {editando && (
            <button type="button" className="botao botao-perigo" onClick={apagar}>
              <Icon name="trash" size={16} /> Apagar música
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
