import { describe, expect, it } from 'vitest';
import { caminhoArtista, musicasDoArtista, nomeDoArtista, normalizarNome } from './artista';

describe('nome do artista', () => {
  it.each([
    ['natan', 'Natan'],
    ['  NATAN ', 'Natan'],
    ['Luiz   Gonzaga', 'luiz gonzaga'],
    ['Flávio José', 'flavio jose'],
  ])('"%s" = "%s"', (a, b) => expect(normalizarNome(a)).toBe(normalizarNome(b)));

  it('nomes diferentes continuam diferentes', () => {
    expect(normalizarNome('Natan')).not.toBe(normalizarNome('Natanzinho'));
  });

  it('endereço com acento, espaço e barra', () => {
    expect(caminhoArtista(' Flávio  José ')).toBe('/artista/Fl%C3%A1vio%20Jos%C3%A9');
    expect(caminhoArtista('AC/DC')).toBe('/artista/AC%2FDC');
  });

  it('junta as grafias e mostra a mais usada', () => {
    const songs = [{ artista: 'natan' }, { artista: 'Natan' }, { artista: 'Outro' }, { artista: ' Natan' }, { artista: '' }];
    const dele = musicasDoArtista(songs, 'NATAN');
    expect(dele).toHaveLength(3);
    expect(nomeDoArtista(dele, 'NATAN')).toBe('Natan');
    expect(musicasDoArtista(songs, ' ')).toEqual([]);
  });
});
