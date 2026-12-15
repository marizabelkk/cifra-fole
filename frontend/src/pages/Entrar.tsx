/**
 * Entrar ou criar conta (fase 2). Sem conta, o app continua funcionando só no aparelho.
 *
 * No cadastro, "Levar as músicas deste aparelho" (marcado por padrão) importa o que está no
 * localStorage em lotes de 50, com barra de progresso. Se cair no meio, "Tentar de novo"
 * continua sem duplicar.
 */
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { acordarServidor, cadastrar, entrar } from '../storage/api';
import { importarDoAparelho, type Progresso, type ResultadoImportacao } from '../storage/importacao';
import { temSessao } from '../storage/sessao';

type Aba = 'entrar' | 'criar';

/** Só caminhos do próprio app (nada de "//outro-site"), e nunca a própria /entrar. */
export function destinoSeguro(voltar: string | null): string {
  if (!voltar || !voltar.startsWith('/') || voltar.startsWith('//') || voltar.startsWith('/entrar')) return '/';
  return voltar;
}

/** Quantas músicas há no aparelho (sem criar a de exemplo). */
function musicasNoAparelho(): number {
  try {
    const data = JSON.parse(localStorage.getItem('cifrafole:musicas') ?? '[]');
    return Array.isArray(data) ? data.length : 0;
  } catch {
    return 0;
  }
}

export function Entrar() {
  const [params] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const destino = destinoSeguro(params.get('voltar'));
  const expirou = Boolean((location.state as { expirou?: boolean } | null)?.expirou);
  // Quem já entrou e abriu /entrar vai direto para o app (mas não no meio da importação).
  const [jaTinhaSessao] = useState(temSessao);

  const [aba, setAba] = useState<Aba>(params.get('aba') === 'criar' ? 'criar' : 'entrar');
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [levar, setLevar] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const [progresso, setProgresso] = useState<Progresso | null>(null);
  const [erroImportacao, setErroImportacao] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoImportacao | null>(null);
  const noAparelho = useMemo(musicasNoAparelho, []);

  // Enquanto a pessoa digita, o servidor gratuito já vai acordando.
  useEffect(acordarServidor, []);

  useEffect(() => {
    document.title = aba === 'entrar' ? 'Entrar · CifraFole' : 'Criar conta · CifraFole';
    return () => {
      document.title = 'CifraFole';
    };
  }, [aba]);

  if (jaTinhaSessao && !progresso) return <Navigate to={destino} replace />;

  const trocarAba = (a: Aba) => {
    setAba(a);
    setErro(null);
  };

  const importar = async () => {
    setErroImportacao(null);
    try {
      const r = await importarDoAparelho(setProgresso);
      if (r.naoCouberam.length > 0) setResultado(r);
      else navigate(destino, { replace: true });
    } catch (e) {
      setErroImportacao((e as Error).message);
    }
  };

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (aba === 'criar' && !nome.trim()) return setErro('Diga como você quer ser chamado.');
    if (!email.trim()) return setErro('Preencha o e-mail.');
    if (!senha) return setErro('Preencha a senha.');
    if (aba === 'criar' && senha.length < 8) return setErro('A senha precisa de pelo menos 8 caracteres.');
    setErro(null);
    setEnviando(true);
    try {
      if (aba === 'entrar') {
        await entrar(email.trim(), senha);
        navigate(destino, { replace: true });
        return;
      }
      await cadastrar(nome.trim(), email.trim(), senha);
      if (levar) {
        setProgresso({ enviadas: 0, total: 0 });
        await importar();
      } else {
        navigate(destino, { replace: true });
      }
    } catch (err) {
      setErro((err as Error).message);
      setEnviando(false);
    }
  };

  const titulo = aba === 'entrar' ? 'Bem-vindo de volta' : 'Crie sua conta';

  return (
    <div className="entrar">
      <FundoBaixos />
      <span className="entrar-marca" aria-hidden="true">
        F7M
      </span>

      <div className="entrar-interno">
        <section className="entrar-apresentacao">
          <Link to="/" className="logo logo-claro" aria-label="CifraFole, início">
            <span className="logo-icone" aria-hidden="true">
              <Icon name="music" size={20} />
            </span>
            <span>CifraFole</span>
          </Link>
          <p className="entrar-etiqueta">Violão · Sanfona · Teclado</p>
          <h1 className="entrar-titulo">
            Cole a cifra.
            <br />
            <span className="entrar-titulo-destaque">Bota o fole</span>
            <br />
            pra cantar.
          </h1>
          <p className="entrar-sub">
            Cada acorde vira desenho: o braço do violão, as teclas e os baixos da sua sanfona, mudando junto com a
            música.
          </p>
          <CartoesDoApp />
        </section>

        <section className="entrar-cartao" aria-labelledby="entrar-form-titulo">
          {progresso ? (
            <Importando
              progresso={progresso}
              erro={erroImportacao}
              resultado={resultado}
              tentarDeNovo={importar}
              continuar={() => navigate(destino, { replace: true })}
            />
          ) : (
            <>
              <div className="abas entrar-abas" role="tablist" aria-label="Entrar ou criar conta">
                {(
                  [
                    ['entrar', 'Entrar'],
                    ['criar', 'Criar conta'],
                  ] as const
                ).map(([a, texto]) => (
                  <button
                    key={a}
                    type="button"
                    role="tab"
                    id={`aba-${a}`}
                    aria-selected={aba === a}
                    aria-controls="entrar-painel"
                    className={'aba' + (aba === a ? ' is-active' : '')}
                    onClick={() => trocarAba(a)}
                  >
                    {texto}
                  </button>
                ))}
              </div>

              <div id="entrar-painel" role="tabpanel" aria-labelledby={`aba-${aba}`}>
                <h2 id="entrar-form-titulo" className="entrar-form-titulo">
                  {titulo}
                </h2>
                <p className="entrar-form-sub">
                  {aba === 'entrar' ? 'Entre para ver suas músicas.' : 'Suas músicas em qualquer aparelho.'}
                </p>

                {expirou && (
                  <p className="entrar-aviso" role="status">
                    <Icon name="info" size={18} />
                    <span>
                      Sua sessão terminou. Entre de novo para continuar.
                      {/\/(nova|editar)$/.test(destino) && ' O que você estava escrevendo continua guardado.'}
                    </span>
                  </p>
                )}

                <form className="entrar-form" onSubmit={enviar} noValidate>
                  {aba === 'criar' && (
                    <label className="campo-grupo">
                      <span className="rotulo">Nome</span>
                      <input
                        className="campo"
                        autoComplete="name"
                        placeholder="Como quer ser chamado"
                        value={nome}
                        onChange={(e) => setNome(e.target.value)}
                        maxLength={100}
                      />
                    </label>
                  )}
                  <label className="campo-grupo">
                    <span className="rotulo">E-mail</span>
                    <input
                      className="campo"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      autoCapitalize="off"
                      placeholder="voce@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      maxLength={254}
                    />
                  </label>
                  <label className="campo-grupo">
                    <span className="rotulo">Senha</span>
                    <input
                      className="campo"
                      type="password"
                      autoComplete={aba === 'entrar' ? 'current-password' : 'new-password'}
                      placeholder={aba === 'entrar' ? 'Sua senha' : 'Pelo menos 8 caracteres'}
                      value={senha}
                      onChange={(e) => setSenha(e.target.value)}
                      maxLength={72}
                    />
                  </label>

                  {aba === 'criar' && (
                    <label className="entrar-check">
                      <input type="checkbox" checked={levar} onChange={(e) => setLevar(e.target.checked)} />
                      <span>
                        Levar as músicas deste aparelho para a minha conta
                        {noAparelho > 0 && (
                          <span className="muted">
                            {' '}
                            ({noAparelho} {noAparelho === 1 ? 'música' : 'músicas'})
                          </span>
                        )}
                      </span>
                    </label>
                  )}

                  {erro && (
                    <p className="erro" role="alert">
                      {erro}
                    </p>
                  )}

                  <button type="submit" className="botao botao-primario botao-grande" disabled={enviando}>
                    {aba === 'entrar' ? (enviando ? 'Entrando…' : 'Entrar') : enviando ? 'Criando conta…' : 'Criar conta'}
                  </button>
                </form>

                <p className="entrar-ou">
                  <span>ou</span>
                </p>
                <Link to={destino} className="botao botao-grande entrar-sem-conta">
                  Continuar sem conta
                </Link>
                <p className="entrar-nota">Sem conta, as músicas ficam salvas só neste aparelho.</p>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function Importando({
  progresso,
  erro,
  resultado,
  tentarDeNovo,
  continuar,
}: {
  progresso: Progresso;
  erro: string | null;
  resultado: ResultadoImportacao | null;
  tentarDeNovo: () => void;
  continuar: () => void;
}) {
  const { enviadas, total } = progresso;
  const pct = total ? Math.round((enviadas / total) * 100) : 0;
  const texto = resultado
    ? 'Músicas levadas para a sua conta'
    : total === 0
      ? 'Levando suas preferências…'
      : `Importando ${enviadas} de ${total} ${total === 1 ? 'música' : 'músicas'}…`;
  return (
    <div className="importando">
      <h2 id="entrar-form-titulo" className="entrar-form-titulo">
        Conta criada
      </h2>
      <p className="entrar-form-sub" aria-live="polite">
        {texto}
      </p>
      <div
        className="importando-barra"
        role="progressbar"
        aria-label="Importação das músicas"
        aria-valuemin={0}
        aria-valuemax={total || 1}
        aria-valuenow={total ? enviadas : 0}
        aria-valuetext={texto}
      >
        <span style={{ width: `${resultado ? 100 : pct}%` }} />
      </div>

      {erro && (
        <>
          <p className="erro" role="alert">
            Parou no meio: {erro} O que já foi não se repete ao tentar de novo.
          </p>
          <button type="button" className="botao botao-primario botao-grande" onClick={tentarDeNovo}>
            Tentar de novo
          </button>
          <button type="button" className="botao botao-grande" onClick={continuar}>
            Continuar sem terminar
          </button>
        </>
      )}

      {resultado && (
        <>
          <p className="entrar-nota">
            {resultado.naoCouberam.length === 1
              ? `"${resultado.naoCouberam[0].titulo}" é grande demais e ficou só neste aparelho.`
              : `${resultado.naoCouberam.length} músicas são grandes demais e ficaram só neste aparelho.`}
          </p>
          <button type="button" className="botao botao-primario botao-grande" onClick={continuar}>
            Ver minhas músicas
          </button>
        </>
      )}
    </div>
  );
}

/** Botões de baixos em diagonal, só de enfeite (alguns acesos). */
function FundoBaixos() {
  const COLUNAS = 9;
  const LINHAS = 13;
  const PASSO = 56;
  const DESCE = 16;
  const acesos = new Set(['0-4', '1-8', '2-2']);
  const botoes = [];
  for (let c = 0; c < COLUNAS; c++) {
    for (let l = 0; l < LINHAS; l++) {
      const chave = `${c}-${l}`;
      botoes.push(
        <circle
          key={chave}
          cx={28 + c * PASSO}
          cy={28 + l * PASSO + c * DESCE}
          r={21}
          className={acesos.has(chave) ? 'fundo-baixo is-aceso' : 'fundo-baixo'}
        />,
      );
    }
  }
  return (
    <svg
      className="entrar-fundo"
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${56 + (COLUNAS - 1) * PASSO} ${56 + (LINHAS - 1) * PASSO + (COLUNAS - 1) * DESCE}`}
      preserveAspectRatio="xMaxYMid slice"
    >
      {botoes}
    </svg>
  );
}

/** Três cartões inclinados mostrando o app: acorde atual com teclado, próximo e tom. */
function CartoesDoApp() {
  // Teclado de 10 teclas brancas (Dó a Mi); acesas as do F7M/C: Dó no baixo, Fá Lá Dó Mi.
  const brancas = 10;
  const acesas = new Set([0, 3, 5, 7, 9]);
  const pretas = [0, 1, 3, 4, 5, 7, 8]; // depois de qual branca vem uma preta
  const L = 16;
  return (
    <div className="entrar-cartoes" aria-hidden="true">
      <div className="cartao-agora">
        <span className="cartao-rotulo">Agora</span>
        <span className="cartao-acorde">F7M/C</span>
        <svg className="mini-teclado" viewBox={`0 0 ${brancas * L + 2} 62`}>
          {Array.from({ length: brancas }, (_, i) => (
            <rect
              key={i}
              x={1 + i * L}
              y={1}
              width={L}
              height={60}
              rx={2}
              className={acesas.has(i) ? 'tecla-branca is-acesa' : 'tecla-branca'}
            />
          ))}
          {pretas.map((i) => (
            <rect key={`p${i}`} x={1 + (i + 1) * L - 5} y={1} width={10} height={36} rx={1.5} className="tecla-preta" />
          ))}
        </svg>
      </div>
      <div className="cartao-depois">
        <span className="cartao-rotulo">Depois</span>
        <span className="cartao-acorde">C</span>
      </div>
      <div className="cartao-tom">Tom: C → D</div>
    </div>
  );
}
