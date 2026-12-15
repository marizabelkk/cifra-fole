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

/** Duração da volta ao topo. */
const VOLTA_MS = 1200;

/**
 * Rola a página sozinha enquanto `active` for true, a `pxPerSec` pixels por segundo.
 *
 * - Posição guardada em fração de pixel e arredondada ao pixel da tela
 *   (devicePixelRatio). Onde o navegador aceita rolagem fracionada, anda em
 *   meio pixel (tela 2×); onde arredonda, anda de 1 em 1 px sem perder a
 *   fração acumulada, nem quando a velocidade muda.
 * - Se a pessoa rolar com o dedo, continua de onde ela deixou.
 * - No fim da página, para e chama `onEnd`. Com `repetirApos` (ms), espera esse tempo,
 *   volta suavemente ao topo e recomeça a descer.
 * - Se a pessoa rolar durante a espera ou a volta, cancela a volta e chama `onEnd`.
 *   Desligar (`active` false: pausa, fim do vídeo) também cancela.
 */
export function useAutoScroll(
  active: boolean,
  pxPerSec: number,
  onEnd: () => void,
  repetirApos: number | null = null,
) {
  const endRef = useRef(onEnd);
  endRef.current = onEnd;
  // Em ref: mudar a velocidade não recomeça a espera nem interrompe a volta ao topo.
  const speedRef = useRef(pxPerSec);
  speedRef.current = pxPerSec;

  useEffect(() => {
    if (!active) return;
    let frame = 0;
    let timer: number | undefined;
    let last = performance.now();
    let pos = window.scrollY;
    const noFim = () => window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;

    const limparEscutas = () => {
      window.removeEventListener('scroll', aoRolarNaEspera);
      window.removeEventListener('wheel', cancelar);
      window.removeEventListener('touchmove', cancelar);
    };
    const cancelar = () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      limparEscutas();
      endRef.current();
    };
    // Continuar no fim não conta: a página pode ter só mudado de altura.
    const aoRolarNaEspera = () => {
      if (Math.abs(window.scrollY - pos) > 2 && !noFim()) cancelar();
    };

    const descer = () => {
      last = performance.now();
      pos = window.scrollY;
      frame = requestAnimationFrame(tick);
    };

    const voltarAoTopo = () => {
      window.removeEventListener('scroll', aoRolarNaEspera);
      const semMovimento = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      if (semMovimento) {
        window.scrollTo(0, 0);
        descer();
        return;
      }
      // Na volta a página se mexe sozinha: qualquer gesto de rolar cancela.
      window.addEventListener('wheel', cancelar, { passive: true });
      window.addEventListener('touchmove', cancelar, { passive: true });
      const inicio = performance.now();
      const de = window.scrollY;
      pos = de;
      const subir = (now: number) => {
        if (Math.abs(window.scrollY - pos) > 2) {
          cancelar();
          return;
        }
        const t = Math.min(Math.max((now - inicio) / VOLTA_MS, 0), 1);
        const suave = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
        window.scrollTo(0, Math.round(de * (1 - suave)));
        pos = window.scrollY;
        if (t < 1) {
          frame = requestAnimationFrame(subir);
          return;
        }
        limparEscutas();
        descer();
      };
      frame = requestAnimationFrame(subir);
    };

    const tick = (now: number) => {
      // Quadros lentos (celular tocando vídeo) não perdem tempo; só uma volta
      // de aba escondida (mais de 1 s parado) não vira um pulo.
      const dt = Math.min((now - last) / 1000, 1);
      last = now;
      const dpr = window.devicePixelRatio || 1;
      // Mais de 2 px de diferença: a pessoa rolou; segue de onde ela está.
      if (Math.abs(window.scrollY - pos) > 2) pos = window.scrollY;
      pos += dt * speedRef.current;
      const target = Math.round(pos * dpr) / dpr;
      if (target !== window.scrollY) window.scrollTo(0, target);
      if (noFim()) {
        // Cifra que cabe inteira na tela: não há o que repetir.
        const temRolagem = document.documentElement.scrollHeight > window.innerHeight + 2;
        if (repetirApos === null || !temRolagem) {
          endRef.current();
          return;
        }
        pos = window.scrollY;
        window.addEventListener('scroll', aoRolarNaEspera, { passive: true });
        timer = window.setTimeout(voltarAoTopo, repetirApos);
        return;
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(frame);
      limparEscutas();
    };
  }, [active, repetirApos]);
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
