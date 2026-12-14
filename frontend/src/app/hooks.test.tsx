import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useAutoScroll } from './hooks';

describe('useAutoScroll', () => {
  let y = 0;
  let frames: FrameRequestCallback[] = [];
  let now = 0;

  beforeEach(() => {
    y = 0;
    frames = [];
    now = 0;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => frames.push(cb));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    Object.defineProperty(window, 'scrollY', { configurable: true, get: () => y });
    Object.defineProperty(window, 'devicePixelRatio', { configurable: true, value: 2 });
    window.scrollTo = ((_: number, top: number) => {
      y = top;
    }) as typeof window.scrollTo;
    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 100000 });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** Roda `n` quadros de 1/60 s. */
  function run(n: number) {
    for (let i = 0; i < n; i++) {
      now += 1000 / 60;
      const cb = frames.shift();
      cb?.(now);
    }
  }

  it('velocidade baixa anda em fração de pixel (meio pixel com tela 2×), sem perder velocidade', () => {
    renderHook(() => useAutoScroll(true, 6, () => {}));
    const seen = new Set<number>();
    for (let i = 0; i < 60; i++) {
      run(1);
      seen.add(y);
    }
    expect([...seen].some((v) => v % 1 === 0.5)).toBe(true);
    expect(y).toBeCloseTo(6, 0); // 6 px em 1 s
  });

  it('rolagem manual: continua de onde a pessoa deixou', () => {
    renderHook(() => useAutoScroll(true, 30, () => {}));
    run(30); // ~15 px
    y = 500; // a pessoa rolou
    run(60); // +30 px
    expect(y).toBeGreaterThan(525);
    expect(y).toBeLessThan(535);
  });

  it('depois de uma pausa longa (aba escondida) anda no máximo 1 s', () => {
    renderHook(() => useAutoScroll(true, 30, () => {}));
    run(1);
    now += 10000;
    run(1);
    expect(y).toBeLessThanOrEqual(31);
  });

  it('quadros lentos (5 por segundo) não deixam a rolagem mais lenta', () => {
    renderHook(() => useAutoScroll(true, 30, () => {}));
    for (let i = 0; i < 5; i++) {
      now += 200;
      frames.shift()?.(now);
    }
    expect(y).toBeCloseTo(30, 0);
  });
});
