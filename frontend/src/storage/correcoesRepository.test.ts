import { beforeEach, describe, expect, it } from 'vitest';
import { chaveAcorde, LocalStorageCorrecoesRepository } from './correcoesRepository';
import { accordionFingering, rightHandKeys } from '../music/accordion';
import { parseChord, ptNote } from '../music/chords';

const AM7_CORRIGIDO = {
  // Quem toca prefere: baixo Lá + botão Lá menor, e o Sol na mão direita.
  baixos: [
    { row: 'baixo' as const, note: 'A' },
    { row: 'menor' as const, note: 'A' },
  ],
  teclas: [67, 57, 60, 64], // Sol4, Lá3, Dó4, Mi4 (fora de ordem de propósito)
};

describe('correcoesRepository (localStorage)', () => {
  let repo: LocalStorageCorrecoesRepository;
  beforeEach(() => {
    localStorage.clear();
    repo = new LocalStorageCorrecoesRepository(localStorage);
  });

  it('salva por nome de acorde e busca de novo', async () => {
    await repo.salvar('Am7', AM7_CORRIGIDO);
    const c = await repo.buscar('Am7');
    expect(c?.simbolo).toBe('Am7');
    expect(c?.baixos).toEqual(AM7_CORRIGIDO.baixos);
    expect(c?.teclas).toEqual([57, 60, 64, 67]);
    expect(JSON.parse(localStorage.getItem('cifrafole:correcoes')!)).toHaveProperty('Am7');
  });

  it('o nome é normalizado (♯/♭ e espaços)', async () => {
    await repo.salvar('F♯m', { baixos: [], teclas: [54] });
    expect(await repo.buscar('F#m')).not.toBeNull();
    expect(chaveAcorde(' B♭7 ')).toBe('Bb7');
  });

  it('acordes diferentes não se misturam (F7M/C ≠ F7M)', async () => {
    await repo.salvar('F7M/C', { baixos: [], teclas: [53] });
    expect(await repo.buscar('F7M')).toBeNull();
  });

  it('salvar de novo substitui a correção', async () => {
    await repo.salvar('Am7', AM7_CORRIGIDO);
    await repo.salvar('Am7', { baixos: [{ row: 'baixo', note: 'A' }], teclas: [] });
    expect((await repo.buscar('Am7'))?.baixos).toHaveLength(1);
    expect(await repo.listar()).toHaveLength(1);
  });

  it('voltar ao automático apaga a correção', async () => {
    await repo.salvar('Am7', AM7_CORRIGIDO);
    await repo.apagar('Am7');
    expect(await repo.buscar('Am7')).toBeNull();
  });

  it('dado estragado no localStorage não quebra', async () => {
    localStorage.setItem('cifrafole:correcoes', '{não é json');
    expect(await repo.listar()).toEqual([]);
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
