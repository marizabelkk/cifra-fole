import { beforeEach, describe, expect, it } from 'vitest';
import { chaveAcorde, LocalStorageCorrecoesRepository, migrarCorrecoes } from './correcoesRepository';
import { accordionFingering, rightHandKeys } from '../music/accordion';
import { parseChord, ptNote } from '../music/chords';
import type { GuitarCorrection } from '../music/guitar';

const AM7_CORRIGIDO = {
  // Quem toca prefere: baixo Lá + botão Lá menor, e o Sol na mão direita.
  baixos: [
    { row: 'baixo' as const, note: 'A' },
    { row: 'menor' as const, note: 'A' },
  ],
  teclas: [67, 57, 60, 64], // Sol4, Lá3, Dó4, Mi4 (fora de ordem de propósito)
};

// Am7 com pestana na 5ª casa: x 0 2 0 1 0 virou 5 7 5 5 5 5.
const AM7_VIOLAO: GuitarCorrection = {
  cordas: [5, 7, 5, 5, 5, 5],
  casaInicial: 5,
  pestana: { casa: 5, daCorda: 0, ateCorda: 5 },
};

const salvo = () => JSON.parse(localStorage.getItem('cifrafole:correcoes')!);

describe('correcoesRepository (localStorage)', () => {
  let repo: LocalStorageCorrecoesRepository;
  beforeEach(() => {
    localStorage.clear();
    repo = new LocalStorageCorrecoesRepository(localStorage);
  });

  it('salva por nome de acorde e busca de novo (sanfona)', async () => {
    await repo.salvar('sanfona', 'Am7', AM7_CORRIGIDO);
    const c = await repo.buscar('sanfona', 'Am7');
    expect(c?.instrumento).toBe('sanfona');
    expect(c?.simbolo).toBe('Am7');
    expect(c?.baixos).toEqual(AM7_CORRIGIDO.baixos);
    expect(c?.teclas).toEqual([57, 60, 64, 67]);
    expect(salvo()).toHaveProperty(['sanfona:Am7']);
  });

  it('salva a correção do violão com cordas, casa inicial e pestana', async () => {
    await repo.salvar('violao', 'Am7', AM7_VIOLAO);
    const c = await repo.buscar('violao', 'Am7');
    expect(c?.instrumento).toBe('violao');
    expect(c?.cordas).toEqual([5, 7, 5, 5, 5, 5]);
    expect(c?.casaInicial).toBe(5);
    expect(c?.pestana).toEqual({ casa: 5, daCorda: 0, ateCorda: 5 });
    expect(salvo()).toHaveProperty(['violao:Am7']);
  });

  it('violão e sanfona são separados: um não muda nem apaga o outro', async () => {
    await repo.salvar('sanfona', 'Am7', AM7_CORRIGIDO);
    expect(await repo.buscar('violao', 'Am7')).toBeNull();
    await repo.salvar('violao', 'Am7', AM7_VIOLAO);
    expect(await repo.listar()).toHaveLength(2);
    await repo.apagar('violao', 'Am7');
    expect(await repo.buscar('violao', 'Am7')).toBeNull();
    expect((await repo.buscar('sanfona', 'Am7'))?.teclas).toEqual([57, 60, 64, 67]);
  });

  it('o violão é guardado já arrumado (dedo fora da janela vira corda solta)', async () => {
    await repo.salvar('violao', 'C', { cordas: [-1, 3, 2, 0, 1, 9], casaInicial: 1, pestana: null });
    expect((await repo.buscar('violao', 'C'))?.cordas).toEqual([-1, 3, 2, 0, 1, 0]);
  });

  it('o nome é normalizado (♯/♭ e espaços)', async () => {
    await repo.salvar('sanfona', 'F♯m', { baixos: [], teclas: [54] });
    expect(await repo.buscar('sanfona', 'F#m')).not.toBeNull();
    expect(chaveAcorde(' B♭7 ')).toBe('Bb7');
  });

  it('acordes diferentes não se misturam (F7M/C ≠ F7M)', async () => {
    await repo.salvar('sanfona', 'F7M/C', { baixos: [], teclas: [53] });
    expect(await repo.buscar('sanfona', 'F7M')).toBeNull();
  });

  it('salvar de novo substitui a correção', async () => {
    await repo.salvar('sanfona', 'Am7', AM7_CORRIGIDO);
    await repo.salvar('sanfona', 'Am7', { baixos: [{ row: 'baixo', note: 'A' }], teclas: [] });
    expect((await repo.buscar('sanfona', 'Am7'))?.baixos).toHaveLength(1);
    expect(await repo.listar()).toHaveLength(1);
  });

  it('voltar ao automático apaga a correção', async () => {
    await repo.salvar('sanfona', 'Am7', AM7_CORRIGIDO);
    await repo.apagar('sanfona', 'Am7');
    expect(await repo.buscar('sanfona', 'Am7')).toBeNull();
    expect(salvo()).toEqual({});
  });

  it('dado estragado no localStorage não quebra', async () => {
    localStorage.setItem('cifrafole:correcoes', '{não é json');
    expect(await repo.listar()).toEqual([]);
  });
});

describe('migração das correções antigas (só sanfona, chave = nome)', () => {
  const ANTIGO = {
    Am7: { simbolo: 'Am7', atualizadaEm: '2026-05-01T10:00:00.000Z', ...AM7_CORRIGIDO },
    'F#m': { simbolo: 'F#m', atualizadaEm: '2026-05-02T10:00:00.000Z', baixos: [], teclas: [54] },
  };

  beforeEach(() => localStorage.clear());

  it('vira sanfona, com chave "sanfona:<nome>", sem perder nenhum campo', async () => {
    localStorage.setItem('cifrafole:correcoes', JSON.stringify(ANTIGO));
    const repo = new LocalStorageCorrecoesRepository(localStorage);
    const am7 = await repo.buscar('sanfona', 'Am7');
    expect(am7).toEqual({ ...ANTIGO.Am7, instrumento: 'sanfona' });
    expect(await repo.buscar('sanfona', 'F#m')).toEqual({ ...ANTIGO['F#m'], instrumento: 'sanfona' });
    expect(await repo.buscar('violao', 'Am7')).toBeNull();
    // A migração é gravada: o formato novo fica no localStorage.
    expect(Object.keys(salvo()).sort()).toEqual(['sanfona:Am7', 'sanfona:F#m']);
    expect(salvo()['sanfona:Am7'].instrumento).toBe('sanfona');
  });

  it('dado já migrado não muda, e a migração pode rodar de novo', () => {
    const uma = migrarCorrecoes(ANTIGO);
    expect(uma.migrou).toBe(true);
    const duas = migrarCorrecoes(JSON.parse(JSON.stringify(uma.correcoes)));
    expect(duas.migrou).toBe(false);
    expect(duas.correcoes).toEqual(uma.correcoes);
  });

  it('uma correção antiga convive com uma nova do violão para o mesmo acorde', async () => {
    localStorage.setItem('cifrafole:correcoes', JSON.stringify(ANTIGO));
    const repo = new LocalStorageCorrecoesRepository(localStorage);
    await repo.salvar('violao', 'Am7', AM7_VIOLAO);
    expect(await repo.listar()).toHaveLength(3);
    expect((await repo.buscar('sanfona', 'Am7'))?.teclas).toEqual(AM7_CORRIGIDO.teclas);
  });

  it('entradas vazias ou inválidas são descartadas', () => {
    const { correcoes } = migrarCorrecoes({ G: null, C: 'x', ...ANTIGO });
    expect(Object.keys(correcoes).sort()).toEqual(['sanfona:Am7', 'sanfona:F#m']);
    expect(migrarCorrecoes([]).correcoes).toEqual({});
  });
});


describe('aplicar a correção (accordion.ts)', () => {
  const am7 = parseChord('Am7')!;

  it('sem correção: regra automática (baixo Lá + botão Dó maior)', () => {
    const f = accordionFingering(am7, 80);
    expect(f.description).toBe('Baixo Lá + botão Dó maior');
    expect(f.corrigido).toBeFalsy();
  });

  it('com correção: os botões e teclas de quem toca, no lugar da regra', () => {
    const f = accordionFingering(am7, 80, AM7_CORRIGIDO);
    expect(f.corrigido).toBe(true);
    expect(f.description).toBe('Baixo Lá + botão Lá menor');
    expect(f.bass?.note).toBe('A');
    expect(f.buttons.map((b) => [b.row, b.columnNote])).toEqual([['menor', 'A']]);
    expect(f.altBass).toBeNull();
    // O Sol não está nos botões: fica na mão direita.
    expect(f.rightHand.map(ptNote)).toEqual(['Sol']);
  });

  it('teclas da correção, com o nome do acorde e o Sol marcado como extra', () => {
    const k = rightHandKeys(am7, 80, AM7_CORRIGIDO);
    expect(k.map((x) => x.midi)).toEqual([57, 60, 64, 67]);
    expect(k.map((x) => ptNote(x.note))).toEqual(['Lá', 'Dó', 'Mi', 'Sol']);
    expect(k.filter((x) => x.extra).map((x) => ptNote(x.note))).toEqual(['Sol']);
  });

});
