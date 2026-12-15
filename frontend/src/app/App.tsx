import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { AvisoServidor } from '../components/AvisoServidor';
import { Layout } from './Layout';
import { SettingsProvider } from './settings';
import { CorrecoesProvider } from './correcoes';
import { Biblioteca } from '../pages/Biblioteca';
import { Musica } from '../pages/Musica';
import { EditarMusica } from '../pages/EditarMusica';
import { Acordes } from '../pages/Acordes';
import { Artista } from '../pages/Artista';
import { Entrar } from '../pages/Entrar';
import { aoExpirarSessao, useUsuario } from '../storage/sessao';

/** Se a sessão cair (renovação recusada), leva para /entrar e volta para onde estava. */
export function VigiaSessao() {
  const navigate = useNavigate();
  const location = useLocation();
  const aqui = location.pathname + location.search;
  useEffect(
    () =>
      aoExpirarSessao(() => {
        if (location.pathname === '/entrar') return;
        navigate(`/entrar?voltar=${encodeURIComponent(aqui)}`, { state: { expirou: true } });
      }),
    [navigate, aqui, location.pathname],
  );
  return null;
}

export function AppRoutes() {
  // Entrar, sair ou trocar de conta (nesta aba ou em outra) recarrega as telas, que passam a
  // ler da conta ou do aparelho.
  const conta = useUsuario()?.id ?? 'aparelho';
  return (
    <Routes>
      <Route path="/entrar" element={<Entrar />} />
      <Route
        element={
          <CorrecoesProvider key={conta}>
            <Layout />
          </CorrecoesProvider>
        }
      >
        <Route path="/" element={<Biblioteca />} />
        <Route path="/acordes" element={<Acordes />} />
        <Route path="/artista/:nome" element={<Artista />} />
        <Route path="/nova" element={<EditarMusica />} />
        <Route path="/musica/:id" element={<Musica />} />
        <Route path="/musica/:id/editar" element={<EditarMusica />} />
        <Route path="*" element={<Biblioteca />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <SettingsProvider>
      <BrowserRouter>
        <VigiaSessao />
        <AvisoServidor />
        <AppRoutes />
      </BrowserRouter>
    </SettingsProvider>
  );
}
