/**
 * Cabeçalho do app, igual em todas as páginas: logo, abas, tema, "Nova música" e a conta
 * ("Entrar" sem login; inicial do nome e "Sair" com login).
 */
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useSettings } from '../app/settings';
import { sair } from '../storage/api';
import { useUsuario } from '../storage/sessao';
import { Icon } from './Icon';

export function Logo() {
  return (
    <Link to="/" className="logo" aria-label="CifraFole, início">
      <span className="logo-icone" aria-hidden="true">
        <Icon name="music" size={20} />
      </span>
      <span className="logo-texto">CifraFole</span>
    </Link>
  );
}

const ABAS = [
  { to: '/', texto: 'Minhas músicas', curto: 'Músicas', end: true },
  { to: '/acordes', texto: 'Acordes', curto: 'Acordes', end: false },
];

/** Primeira letra do nome (ou do e-mail), maiúscula. */
export function inicial(nome: string, email = ''): string {
  const letra = [...(nome.trim() || email.trim())][0] ?? '?';
  return letra.toLocaleUpperCase('pt-BR');
}

function Conta() {
  const usuario = useUsuario();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  if (!usuario) {
    const voltar = pathname === '/' ? '' : `?voltar=${encodeURIComponent(pathname + search)}`;
    return (
      <Link to={`/entrar${voltar}`} className="botao conta-botao" aria-label="Entrar">
        <Icon name="user" size={18} className="mostra-celular" />
        <span className="esconde-celular">Entrar</span>
      </Link>
    );
  }
  const sairDaConta = () => {
    // A saída vale na hora neste aparelho; avisar o servidor (que pode estar dormindo) não segura a tela.
    void sair();
    navigate('/');
  };
  return (
    <div className="conta">
      <span className="avatar" title={`${usuario.nome} (${usuario.email})`} aria-hidden="true">
        {inicial(usuario.nome, usuario.email)}
      </span>
      <span className="sr-only">Conectado como {usuario.nome}.</span>
      <button type="button" className="botao conta-botao" onClick={sairDaConta} aria-label="Sair">
        <Icon name="logout" size={18} className="mostra-celular" />
        <span className="esconde-celular">Sair</span>
      </button>
    </div>
  );
}

export function Cabecalho() {
  const { theme, toggleTheme } = useSettings();
  return (
    <header className="topo">
      <div className="topo-interno">
        <Logo />
        <nav className="topo-nav" aria-label="Principal">
          {ABAS.map((a) => (
            <NavLink key={a.to} to={a.to} end={a.end} className="nav-link" aria-label={a.texto}>
              {a.curto === a.texto ? (
                a.texto
              ) : (
                <>
                  <span className="esconde-celular">{a.texto}</span>
                  <span className="mostra-celular" aria-hidden="true">
                    {a.curto}
                  </span>
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <div className="topo-acoes">
          <span className="seletor-baixos" aria-label="Sanfona de 80 baixos">
            80 baixos
          </span>
          <button
            type="button"
            className="botao botao-icone"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro'}
            title={theme === 'dark' ? 'Tema claro' : 'Tema escuro'}
          >
            <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
          </button>
          <Link to="/nova" className="botao botao-primario" aria-label="Nova música">
            <Icon name="plus" size={18} />
            <span className="esconde-celular">Nova música</span>
          </Link>
          <Conta />
        </div>
      </div>
    </header>
  );
}
