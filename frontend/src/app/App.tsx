import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Layout } from './Layout';
import { SettingsProvider } from './settings';
import { CorrecoesProvider } from './correcoes';
import { Biblioteca } from '../pages/Biblioteca';
import { Musica } from '../pages/Musica';
import { EditarMusica } from '../pages/EditarMusica';
import { Acordes } from '../pages/Acordes';

export function AppRoutes() {
  return (
    <Routes>
      <Route
        element={
          <CorrecoesProvider>
            <Layout />
          </CorrecoesProvider>
        }
      >
        <Route path="/" element={<Biblioteca />} />
        <Route path="/acordes" element={<Acordes />} />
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
        <AppRoutes />
      </BrowserRouter>
    </SettingsProvider>
  );
}
