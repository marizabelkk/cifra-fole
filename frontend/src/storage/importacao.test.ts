import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { encerrarSessao } from './sessao';
import { importarDoAparelho, type Progresso } from './importacao';
import { fakeApi, jaLogado, renovacaoQueAceita } from '../testes/fakeApi';
import type { Song } from './songRepository';

function musica(i: number, extra: Partial<Song> = {}): Song {
  return {
    id: `local-${i}`,
    titulo: `Música ${i}`,
    artista: '',
    estilo: 'Forró',
    tom: 'C',
    texto: 'C  G\nLá lá lá',
    favorita: false,
    transposicao: 0,
    criadoEm: '2026-01-01T00:00:00.000Z',
    atualizadoEm: `2026-01-01T00:00:${String(i % 60).padStart(2, '0')}.000Z`,
    abertaEm: null,
    ...extra,
  };
}

beforeEach(() => {
  localStorage.clear();
  encerrarSessao();
  jaLogado();
});
afterEach(() => vi.unstubAllGlobals());

const aceitaTudo = () => (c: { body: unknown }) => {
  const n = (c.body as { musicas: unknown[] }).musicas.length;
  return { status: 200, body: { musicas: { importados: n, pulados: 0 } } };
};

describe('importarDoAparelho', () => {
  it('manda as músicas em lotes de 50, com o resto só no primeiro lote, e informa o progresso', async () => {
    localStorage.setItem('cifrafole:musicas', JSON.stringify(Array.from({ length: 120 }, (_, i) => musica(i))));
    localStorage.setItem(
      'cifrafole:correcoes',
      JSON.stringify({ 'violao:Am': { instrumento: 'violao', simbolo: 'Am', atualizadaEm: 'x', cordas: [-1, 0, 2, 2, 1, 0], casaInicial: 1, pestana: null } }),
    );
    localStorage.setItem('cifrafole:acordes-sabidos', JSON.stringify(['Am', 'G']));
    localStorage.setItem('cifrafole:tema', 'dark');

    const { de } = fakeApi({ 'POST /api/auth/renovar': renovacaoQueAceita(), 'POST /api/importar': aceitaTudo() });
    const progresso: Progresso[] = [];
    const r = await importarDoAparelho((p) => progresso.push(p));

    const lotes = de('POST /api/importar').map((c) => c.body as Record<string, unknown[]>);
    expect(lotes.map((l) => l.musicas.length)).toEqual([50, 50, 20]);
    expect(lotes[0].correcoes).toHaveLength(1);
    expect(lotes[0].acordesSabidos).toEqual(['Am', 'G']);
    expect(lotes[0].configuracao).toMatchObject({ tema: 'dark', baixos: 80 });
    expect(Object.keys(lotes[1])).toEqual(['musicas']);
    // O id do aparelho vai junto: é por ele que o servidor não duplica.
    expect(new Set(lotes.flatMap((l) => l.musicas.map((m) => (m as Song).id))).size).toBe(120);

    expect(progresso).toEqual([
      { enviadas: 0, total: 120 },
      { enviadas: 50, total: 120 },
      { enviadas: 100, total: 120 },
      { enviadas: 120, total: 120 },
    ]);
    expect(r).toEqual({ importadas: 120, jaEstavam: 0, naoCouberam: [] });
    // Os dados do aparelho continuam lá.
    expect(JSON.parse(localStorage.getItem('cifrafole:musicas')!)).toHaveLength(120);
  });

  it('se cair no meio, chamar de novo reenvia tudo e o servidor conta o que já estava', async () => {
    localStorage.setItem('cifrafole:musicas', JSON.stringify(Array.from({ length: 60 }, (_, i) => musica(i))));
    const naConta = new Set<string>();
    let falhar = true;
    fakeApi({
      'POST /api/auth/renovar': renovacaoQueAceita(),
      'POST /api/importar': (c) => {
        const lote = (c.body as { musicas: Song[] }).musicas;
        if (naConta.size >= 50 && falhar) {
          falhar = false;
          return { status: 503, body: { codigo: 'erro_interno', mensagem: 'Caiu.' } };
        }
        let importados = 0;
        for (const m of lote) if (!naConta.has(m.id)) (naConta.add(m.id), importados++);
        return { status: 200, body: { musicas: { importados, pulados: lote.length - importados } } };
      },
    });
    await expect(importarDoAparelho()).rejects.toMatchObject({ message: 'Caiu.' });
    expect(naConta.size).toBe(50);
    const r = await importarDoAparelho();
    expect(r).toMatchObject({ importadas: 10, jaEstavam: 50 });
    expect(naConta.size).toBe(60);
  });

  it('sem músicas, ainda manda um lote com as preferências', async () => {
    localStorage.setItem('cifrafole:musicas', '[]');
    const { de } = fakeApi({ 'POST /api/auth/renovar': renovacaoQueAceita(), 'POST /api/importar': aceitaTudo() });
    await importarDoAparelho();
    expect(de('POST /api/importar')).toHaveLength(1);
    expect(de('POST /api/importar')[0].body).toMatchObject({ musicas: [], configuracao: { baixos: 80 } });
  });

  it('música maior que o limite do servidor fica só no aparelho, sem derrubar o lote', async () => {
    const grande = musica(2, { texto: 'á'.repeat(30 * 1024) }); // 60 KB em UTF-8
    localStorage.setItem('cifrafole:musicas', JSON.stringify([musica(1), grande]));
    const { de } = fakeApi({ 'POST /api/auth/renovar': renovacaoQueAceita(), 'POST /api/importar': aceitaTudo() });
    const r = await importarDoAparelho();
    expect((de('POST /api/importar')[0].body as { musicas: Song[] }).musicas.map((m) => m.id)).toEqual(['local-1']);
    expect(r.naoCouberam.map((m) => m.id)).toEqual(['local-2']);
  });
});
