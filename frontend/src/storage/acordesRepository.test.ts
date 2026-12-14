import { beforeEach, describe, expect, it } from 'vitest';
import { LocalStorageAcordesRepository } from './acordesRepository';

describe('acordesRepository (localStorage)', () => {
  beforeEach(() => localStorage.clear());

  it('marca, lista e desmarca, guardando na chave cifrafole:acordes-sabidos', async () => {
    const repo = new LocalStorageAcordesRepository(localStorage);
    expect(await repo.listar()).toEqual([]);
    await repo.marcar('D7');
    await repo.marcar('F7M/C');
    expect(await repo.listar()).toEqual(['D7', 'F7M/C']);
    expect(JSON.parse(localStorage.getItem('cifrafole:acordes-sabidos')!)).toEqual(['D7', 'F7M/C']);
    await repo.desmarcar('D7');
    expect(await repo.listar()).toEqual(['F7M/C']);
  });

  it('normaliza o nome e não repete', async () => {
    const repo = new LocalStorageAcordesRepository(localStorage);
    await repo.marcar('F♯m');
    await repo.marcar('F#m');
    expect(await repo.listar()).toEqual(['F#m']);
    await repo.desmarcar('F♯m');
    expect(await repo.listar()).toEqual([]);
  });

  it('continua valendo depois de recarregar (outra instância)', async () => {
    await new LocalStorageAcordesRepository(localStorage).marcar('Am');
    expect(await new LocalStorageAcordesRepository(localStorage).listar()).toEqual(['Am']);
  });

  it('dado inválido no storage vira lista vazia', async () => {
    localStorage.setItem('cifrafole:acordes-sabidos', '{quebrado');
    expect(await new LocalStorageAcordesRepository(localStorage).listar()).toEqual([]);
    localStorage.setItem('cifrafole:acordes-sabidos', '{"a":1}');
    expect(await new LocalStorageAcordesRepository(localStorage).listar()).toEqual([]);
  });
});
