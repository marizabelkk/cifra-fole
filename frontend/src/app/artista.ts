/** Artista das músicas salvas: comparação de nomes e endereço da página. */

/** Nome para comparar: sem diferenciar maiúsculas, acentos e espaços extras. */
export function normalizarNome(s: string): string {
  return s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ');
}

export function caminhoArtista(nome: string): string {
  return `/artista/${encodeURIComponent(nome.trim().replace(/\s+/g, ' '))}`;
}

/** Músicas do artista, na ordem recebida. */
export function musicasDoArtista<T extends { artista: string }>(songs: T[], nome: string): T[] {
  const alvo = normalizarNome(nome);
  return alvo ? songs.filter((s) => normalizarNome(s.artista) === alvo) : [];
}

/** Como mostrar o nome: a grafia mais usada nas músicas; empate, a primeira da lista. */
export function nomeDoArtista(songs: { artista: string }[], nome: string): string {
  const vezes = new Map<string, number>();
  for (const s of songs) {
    const grafia = s.artista.trim().replace(/\s+/g, ' ');
    vezes.set(grafia, (vezes.get(grafia) ?? 0) + 1);
  }
  let melhor = nome.trim();
  let max = 0;
  for (const [grafia, n] of vezes) if (n > max) [melhor, max] = [grafia, n];
  return melhor;
}
