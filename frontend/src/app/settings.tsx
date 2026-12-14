/**
 * Preferências guardadas no navegador: tema (RF12), tamanho da letra (RF08)
 * e instrumento mostrado no painel (violão ou sanfona). A sanfona é de 80 baixos.
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { DEFAULT_BASS_COUNT, type BassCount } from '../music/accordion';

export type Theme = 'light' | 'dark';
export type Instrumento = 'violao' | 'sanfona';

interface Settings {
  theme: Theme;
  setTheme: (t: Theme) => void;
  toggleTheme: () => void;
  basses: BassCount;
  fontSize: number;
  setFontSize: (n: number) => void;
  instrumento: Instrumento;
  setInstrumento: (i: Instrumento) => void;
  /** "Acompanhar acordes sozinho" durante a rolagem (desligado por padrão). */
  acompanhar: boolean;
  setAcompanhar: (v: boolean) => void;
}

const KEY_THEME = 'cifrafole:tema';
const KEY_FONT = 'cifrafole:fonte';
const KEY_INSTRUMENTO = 'cifrafole:instrumento';
const KEY_ACOMPANHAR = 'cifrafole:acompanhar';

export const FONT_MIN = 12;
export const FONT_MAX = 28;
export const FONT_DEFAULT = 17;

function initialTheme(): Theme {
  const saved = localStorage.getItem(KEY_THEME);
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function initialFont(): number {
  const saved = Number(localStorage.getItem(KEY_FONT));
  return saved >= FONT_MIN && saved <= FONT_MAX ? saved : FONT_DEFAULT;
}

function initialInstrumento(): Instrumento {
  return localStorage.getItem(KEY_INSTRUMENTO) === 'violao' ? 'violao' : 'sanfona';
}

const SettingsContext = createContext<Settings | null>(null);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(initialTheme);
  const basses = DEFAULT_BASS_COUNT;
  const [fontSize, setFontSizeRaw] = useState<number>(initialFont);
  const [instrumento, setInstrumento] = useState<Instrumento>(initialInstrumento);
  const [acompanhar, setAcompanhar] = useState<boolean>(() => localStorage.getItem(KEY_ACOMPANHAR) === 'sim');

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(KEY_THEME, theme);
    // Cor da barra do navegador no celular, lida dos tokens do tema.
    const bar = getComputedStyle(document.documentElement).getPropertyValue('--surface').trim();
    if (bar) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bar);
  }, [theme]);

  useEffect(() => localStorage.setItem(KEY_INSTRUMENTO, instrumento), [instrumento]);
  useEffect(() => localStorage.setItem(KEY_ACOMPANHAR, acompanhar ? 'sim' : 'nao'), [acompanhar]);

  useEffect(() => {
    localStorage.setItem(KEY_FONT, String(fontSize));
    document.documentElement.style.setProperty('--cifra-size', `${fontSize}px`);
  }, [fontSize]);

  const value = useMemo<Settings>(
    () => ({
      theme,
      setTheme,
      toggleTheme: () => setTheme((t) => (t === 'dark' ? 'light' : 'dark')),
      basses,
      fontSize,
      setFontSize: (n) => setFontSizeRaw(Math.min(FONT_MAX, Math.max(FONT_MIN, n))),
      instrumento,
      setInstrumento,
      acompanhar,
      setAcompanhar,
    }),
    [theme, basses, fontSize, instrumento, acompanhar],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Settings {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings fora do SettingsProvider');
  return ctx;
}
