import { Outlet } from 'react-router-dom';
import { Cabecalho } from '../components/Cabecalho';

export function Layout() {
  return (
    <>
      <a className="pular" href="#conteudo">
        Pular para o conteúdo
      </a>
      <Cabecalho />
      <main id="conteudo" className="conteudo">
        <Outlet />
      </main>
    </>
  );
}
