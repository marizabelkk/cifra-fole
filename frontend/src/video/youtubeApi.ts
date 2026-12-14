/**
 * Carrega a YouTube IFrame Player API só quando precisa (no clique em
 * "Tocar com o vídeo"), uma vez por página.
 *
 * O script vem de youtube.com (o YouTube não o oferece pelo domínio nocookie);
 * o player em si é criado com host youtube-nocookie.com.
 */

export const YT_SCRIPT_URL = 'https://www.youtube.com/iframe_api';
export const YT_NOCOOKIE_HOST = 'https://www.youtube-nocookie.com';

/** Estados do player (YT.PlayerState). */
export const YT_STATE = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const;

/** Só a parte da API que o app usa. */
export interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlaybackRate(): number;
  getPlayerState(): number;
  destroy(): void;
}

export interface YTPlayerOptions {
  videoId: string;
  host?: string;
  width?: string | number;
  height?: string | number;
  playerVars?: Record<string, string | number>;
  events?: {
    onReady?: (e: { target: YTPlayer }) => void;
    onStateChange?: (e: { data: number; target: YTPlayer }) => void;
    onError?: (e: { data: number; target: YTPlayer }) => void;
  };
}

export interface YTNamespace {
  Player: new (element: HTMLElement | string, options: YTPlayerOptions) => YTPlayer;
}

declare global {
  interface Window {
    YT?: YTNamespace;
    onYouTubeIframeAPIReady?: () => void;
  }
}

let loading: Promise<YTNamespace> | null = null;

export function loadYoutubeApi(timeoutMs = 15000): Promise<YTNamespace> {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (loading) return loading;

  loading = new Promise<YTNamespace>((resolve, reject) => {
    const fail = (msg: string) => {
      loading = null;
      reject(new Error(msg));
    };
    const timer = window.setTimeout(() => fail('Tempo esgotado ao carregar o YouTube'), timeoutMs);
    const previous = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      previous?.();
      window.clearTimeout(timer);
      if (window.YT?.Player) resolve(window.YT);
      else fail('API do YouTube incompleta');
    };
    const script = document.createElement('script');
    script.src = YT_SCRIPT_URL;
    script.async = true;
    script.onerror = () => {
      window.clearTimeout(timer);
      script.remove();
      fail('Não foi possível carregar o YouTube');
    };
    document.head.appendChild(script);
  });
  return loading;
}

/** Mensagem para cada erro do player (evento onError). */
export function youtubeErrorMessage(code: number | 'load'): string {
  switch (code) {
    case 101:
    case 150:
      return 'O dono deste vídeo não permite que ele toque fora do YouTube.';
    case 100:
      return 'Este vídeo não existe mais ou é privado.';
    case 'load':
      return 'Não foi possível carregar o player do YouTube. Confira a internet.';
    default:
      return 'Não foi possível tocar este vídeo aqui.';
  }
}
