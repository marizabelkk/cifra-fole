import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AvisoServidor } from '../components/AvisoServidor';
import { api, entrar } from './api';
import { encerrarSessao } from './sessao';
import { esquecerServidor } from './servidor';
import { jaLogado, respostaAuth } from '../testes/fakeApi';

const SAUDE = '/actuator/health/liveness';

type Estado = 'de_pe' | 'dormindo' | 'sem_internet';

/** Servidor que muda de estado durante o teste. Dormindo, a hospedagem responde sem CORS. */
function servidor(inicial: Estado) {
  const s = { estado: inicial, pedidos: [] as string[] };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      const caminho = new URL(url, 'http://api.test').pathname;
      if (init.mode !== 'no-cors') s.pedidos.push(`${init.method ?? 'GET'} ${caminho}`);
      if (s.estado === 'sem_internet') throw new TypeError('Failed to fetch');
      if (s.estado === 'dormindo') {
        if (init.mode === 'no-cors') return new Response(null);
        throw new TypeError('Failed to fetch');
      }
      if (caminho === SAUDE) return new Response('{"status":"UP"}');
      if (caminho.startsWith('/api/auth/')) return new Response(JSON.stringify(respostaAuth(1)));
      return new Response('[]');
    }),
  );
  return s;
}

const passar = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  vi.useFakeTimers();
  localStorage.clear();
  encerrarSessao();
  esquecerServidor();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  esquecerServidor();
});

describe('servidor dormindo', () => {
  it('mostra "Acordando o servidor…", espera e manda o login uma vez só', async () => {
    const s = servidor('dormindo');
    render(<AvisoServidor />);
    const login = entrar('ana@exemplo.com', 'segredo123');
    await passar(1_000);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    await passar(60_000);
    expect(screen.getByRole('status')).toHaveTextContent('Acordando o servidor…');
    expect(s.pedidos).not.toContain('POST /api/auth/login');

    s.estado = 'de_pe';
    await passar(4_000);
    await expect(login).resolves.toMatchObject({ token: 'token-1' });
    expect(s.pedidos.filter((p) => p === 'POST /api/auth/login')).toHaveLength(1);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('chamadas ao mesmo tempo esperam juntas, e o refresh token vai uma vez só', async () => {
    jaLogado();
    const s = servidor('dormindo');
    const todas = Promise.all([api('/api/musicas'), api('/api/correcoes')]);
    await passar(30_000);
    const saude = s.pedidos.length;
    expect(saude).toBeLessThanOrEqual(11);
    expect(new Set(s.pedidos)).toEqual(new Set([`GET ${SAUDE}`]));
    s.estado = 'de_pe';
    await passar(4_000);
    await todas;
    expect(s.pedidos.filter((p) => p === 'POST /api/auth/renovar')).toHaveLength(1);
  });

  it('se não acordar em 4 minutos, desiste com uma mensagem própria', async () => {
    servidor('dormindo');
    render(<AvisoServidor />);
    const erro = entrar('ana@exemplo.com', 'segredo123').catch((e) => e);
    await passar(4 * 60_000 + 5_000);
    expect(await erro).toMatchObject({ codigo: 'servidor_dormindo' });
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });
});

it('sem internet, o erro de conexão aparece em poucos segundos', async () => {
  const s = servidor('sem_internet');
  const erro = entrar('ana@exemplo.com', 'segredo123').catch((e) => e);
  await passar(4_000);
  expect(await erro).toMatchObject({ codigo: 'sem_conexao' });
  expect(s.pedidos).not.toContain('POST /api/auth/login');
});

it('com o servidor acordado, só volta a perguntar depois de 10 minutos', async () => {
  const s = servidor('de_pe');
  const perguntas = () => s.pedidos.filter((p) => p === `GET ${SAUDE}`).length;
  await entrar('ana@exemplo.com', 'segredo123');
  await entrar('ana@exemplo.com', 'segredo123');
  expect(perguntas()).toBe(1);
  await passar(10 * 60_000 + 1);
  await entrar('ana@exemplo.com', 'segredo123');
  expect(perguntas()).toBe(2);
});
