/**
 * Links do YouTube → ID do vídeo (11 caracteres).
 *
 * Aceita: youtube.com/watch?v=ID, m.youtube.com/watch?v=ID, youtu.be/ID e
 * youtube.com/shorts/ID, com ou sem "https://" e "www.", com parâmetros extras
 * (&t=, ?si=, &list=...). Só o ID é salvo na música.
 */

const ID_RE = /^[A-Za-z0-9_-]{11}$/;

export function isYoutubeId(id: string): boolean {
  return ID_RE.test(id);
}

/** Devolve o ID do vídeo, ou null se o link não for de um vídeo do YouTube. */
export function extractYoutubeId(input: string): string | null {
  const raw = input.trim();
  if (!raw || /\s/.test(raw)) return null;

  let url: URL;
  try {
    url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;

  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  let id: string | null = null;

  if (host === 'youtu.be') {
    const m = /^\/([^/]+)\/?$/.exec(url.pathname);
    id = m ? m[1] : null;
  } else if (host === 'youtube.com' || host === 'm.youtube.com') {
    if (url.pathname === '/watch' || url.pathname === '/watch/') {
      id = url.searchParams.get('v');
    } else {
      const m = /^\/shorts\/([^/]+)\/?$/.exec(url.pathname);
      id = m ? m[1] : null;
    }
  }

  return id && isYoutubeId(id) ? id : null;
}

export type YoutubeFieldResult = { ok: true; id: string | null } | { ok: false; error: string };

/** Valida o campo "Link do YouTube" (vazio = sem vídeo). */
export function parseYoutubeField(input: string): YoutubeFieldResult {
  if (!input.trim()) return { ok: true, id: null };
  const id = extractYoutubeId(input);
  if (id) return { ok: true, id };
  return {
    ok: false,
    error: 'Link do YouTube inválido. Use um link de vídeo, como https://youtu.be/… ou https://www.youtube.com/watch?v=…',
  };
}

export const youtubeShortUrl = (id: string) => `https://youtu.be/${id}`;
export const youtubeWatchUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;
