/** Cabeçalho do app, igual em todas as páginas: logo, abas, tema e "Nova música". */
import { Link, NavLink } from 'react-router-dom';
import { useSettings } from '../app/settings';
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
  { to: '/', texto: 'Minhas músicas', end: true },
  { to: '/acordes', texto: 'Acordes', end: false },
];

export function Cabecalho() {
  const { theme, toggleTheme } = useSettings();
  return (
    <header className="topo">
      <div className="topo-interno">
        <Logo />
        <nav className="topo-nav" aria-label="Principal">
          {ABAS.map((a) => (
            <NavLink key={a.to} to={a.to} end={a.end} className="nav-link">
              {a.texto}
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
        </div>
      </div>
    </header>
  );
}
