import { useEffect, useRef, useState } from 'react';

export function useMediaQuery(query: string): boolean {
  const get = () => (typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(query).matches : false);
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    if (!window.matchMedia) return;
    const mql = window.matchMedia(query);
    const onChange = () => setMatches(mql.matches);
    onChange();
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

/** Velocidades da rolagem automática, em pixels por segundo (RF09). */
export const SCROLL_SPEEDS = [8, 14, 22, 32, 45, 60];

/**
 * Rola a página sozinha enquanto `active` for true, a `pxPerSec` pixels por segundo.
 *
 * - Posição guardada em fração de pixel e arredondada ao pixel da tela
 *   (devicePixelRatio). Onde o navegador aceita rolagem fracionada, anda em
 *   meio pixel (tela 2×); onde arredonda, anda de 1 em 1 px sem perder a
 *   fração acumulada, nem quando a velocidade muda.
 * - Se a pessoa rolar com o dedo, continua de onde ela deixou.
 * - Com `stopAtEnd`, para no fim da página e chama `onEnd`.
 */
export function useAutoScroll(active: boolean, pxPerSec: number, onEnd: () => void, stopAtEnd = true) {
  const endRef = useRef(onEnd);
  endRef.current = onEnd;

  useEffect(() => {
    if (!active || !(pxPerSec > 0)) return;
    let frame = 0;
    let last = performance.now();
    let pos = window.scrollY;
    const tick = (now: number) => {
      // Quadros lentos (celular tocando vídeo) não perdem tempo; só uma volta
      // de aba escondida (mais de 1 s parado) não vira um pulo.
      const dt = Math.min((now - last) / 1000, 1);
      last = now;
      const dpr = window.devicePixelRatio || 1;
      // Mais de 2 px de diferença: a pessoa rolou; segue de onde ela está.
      if (Math.abs(window.scrollY - pos) > 2) pos = window.scrollY;
      pos += dt * pxPerSec;
      const target = Math.round(pos * dpr) / dpr;
      if (target !== window.scrollY) window.scrollTo(0, target);
      const bottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      if (bottom && stopAtEnd) {
        endRef.current();
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, pxPerSec, stopAtEnd]);
}

/** "Aberta hoje", "Aberta ontem", "Aberta há 3 dias"... */
export function relativeDay(iso: string | null, prefix: string): string {
  if (!iso) return '';
  const then = new Date(iso);
  const now = new Date();
  const startOf = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((startOf(now) - startOf(then)) / 86_400_000);
  if (days <= 0) return `${prefix} hoje`;
  if (days === 1) return `${prefix} ontem`;
  if (days < 7) return `${prefix} há ${days} dias`;
  if (days < 14) return `${prefix} semana passada`;
  if (days < 60) return `${prefix} há ${Math.floor(days / 7)} semanas`;
  return `${prefix} em ${then.toLocaleDateString('pt-BR')}`;
}
