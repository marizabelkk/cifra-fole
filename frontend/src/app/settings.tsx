/**
 * Preferências: tema (RF12), tamanho da letra (RF08) e instrumento mostrado no painel
 * (violão ou sanfona). A sanfona é de 80 baixos.
 *
 * O aparelho guarda uma cópia (abre na hora, sem esperar a rede). Com login, as
 * preferências da conta vêm de configuracoesRepository e cada mudança é salva lá.
 */
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { DEFAULT_BASS_COUNT, type BassCount } from '../music/accordion';
import {
  CHAVES,
  FONT_MAX,
  FONT_MIN,
  configuracaoLocal,
  configuracoesRepository,
  lerEspera,
  type Configuracao,
  type EsperaRepetir,
  type Instrumento,
  type Tema,
} from '../storage/configuracoesRepository';
import { useUsuario } from '../storage/sessao';

export { FONT_DEFAULT, FONT_MAX, FONT_MIN } from '../storage/configuracoesRepository';
export type Theme = Tema;
export type { Instrumento };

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
  /** Posição do controle de velocidade da rolagem (0 a 5). */
  velocidade: number;
  setVelocidade: (v: number) => void;
  /** "Repetir ao chegar no fim" da rolagem (ligado por padrão) e a espera, em segundos. */
  repetir: boolean;
  setRepetir: (v: boolean) => void;
  esperaRepetir: EsperaRepetir;
  setEsperaRepetir: (s: EsperaRepetir) => void;
}

function temaDoSistema(): Theme {
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

const SettingsContext = createContext<Settings | null>(null);

/** Espera antes de salvar na conta (o tamanho da letra muda vários passos seguidos). */
const ESPERA_SALVAR = 600;

export function SettingsProvider({ children }: { children: ReactNode }) {
  const inicial = useMemo(() => configuracaoLocal(localStorage, temaDoSistema()), []);
  const [theme, setTheme] = useState<Theme>(inicial.tema);
  const basses = DEFAULT_BASS_COUNT;
  const [fontSize, setFontSizeRaw] = useState<number>(inicial.tamanhoLetra);
  const [instrumento, setInstrumento] = useState<Instrumento>(inicial.instrumento);
  const [acompanhar, setAcompanhar] = useState<boolean>(inicial.acompanhar);
  const [velocidade, setVelocidade] = useState<number>(inicial.velocidade);
  const [repetir, setRepetir] = useState<boolean>(inicial.repetir);
  const [esperaRepetir, setEsperaRepetir] = useState<EsperaRepetir>(inicial.esperaRepetir);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(CHAVES.tema, theme);
    // Cor da barra do navegador no celular, lida dos tokens do tema.
    const bar = getComputedStyle(document.documentElement).getPropertyValue('--surface').trim();
    if (bar) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bar);
  }, [theme]);

  useEffect(() => localStorage.setItem(CHAVES.instrumento, instrumento), [instrumento]);
  useEffect(() => localStorage.setItem(CHAVES.acompanhar, acompanhar ? 'sim' : 'nao'), [acompanhar]);
  useEffect(() => localStorage.setItem(CHAVES.velocidade, String(velocidade)), [velocidade]);
  useEffect(() => localStorage.setItem(CHAVES.repetir, repetir ? 'sim' : 'nao'), [repetir]);
  useEffect(() => localStorage.setItem(CHAVES.esperaRepetir, String(esperaRepetir)), [esperaRepetir]);

  useEffect(() => {
    localStorage.setItem(CHAVES.fonte, String(fontSize));
    document.documentElement.style.setProperty('--cifra-size', `${fontSize}px`);
  }, [fontSize]);

  // Conta: ao entrar (ou trocar de conta), aplica as preferências dela, se houver.
  const usuario = useUsuario();
  const usuarioId = usuario?.id ?? null;
  /** Última configuração que veio da conta ou foi mandada para ela (não manda de novo). */
  const sincronizada = useRef<string | null>(null);
  const [carregando, setCarregando] = useState(false);

  useEffect(() => {
    sincronizada.current = null;
    if (!usuarioId) return;
    let vivo = true;
    setCarregando(true);
    configuracoesRepository
      .buscar()
      .then((c) => {
        if (!vivo || !c) return;
        sincronizada.current = JSON.stringify(c);
        setTheme(c.tema);
        setFontSizeRaw(c.tamanhoLetra);
        setInstrumento(c.instrumento);
        setAcompanhar(c.acompanhar);
        setVelocidade(c.velocidade);
        // API de antes destas opções: valem os padrões.
        setRepetir(c.repetir ?? true);
        setEsperaRepetir(lerEspera(c.esperaRepetir));
      })
      .catch(() => {
        /* sem rede: fica com as do aparelho */
      })
      .finally(() => {
        if (vivo) setCarregando(false);
      });
    return () => {
      vivo = false;
    };
  }, [usuarioId]);

  // Com login, cada mudança vai para a conta.
  useEffect(() => {
    if (!usuarioId || carregando) return;
    const c: Configuracao = {
      instrumento,
      baixos: 80,
      tema: theme,
      tamanhoLetra: fontSize,
      acompanhar,
      velocidade,
      repetir,
      esperaRepetir,
    };
    const texto = JSON.stringify(c);
    if (sincronizada.current === null) {
      // A conta ainda não tem preferências: só salva quando a pessoa mudar alguma.
      sincronizada.current = texto;
      return;
    }
    if (texto === sincronizada.current) return;
    const t = window.setTimeout(() => {
      sincronizada.current = texto;
      configuracoesRepository.salvar(c).catch(() => {
        // Não salvou: a próxima mudança tenta de novo.
        sincronizada.current = '';
      });
    }, ESPERA_SALVAR);
    return () => window.clearTimeout(t);
  }, [usuarioId, carregando, theme, fontSize, instrumento, acompanhar, velocidade, repetir, esperaRepetir]);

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
      velocidade,
      setVelocidade,
      repetir,
      setRepetir,
      esperaRepetir,
      setEsperaRepetir,
    }),
    [theme, basses, fontSize, instrumento, acompanhar, velocidade, repetir, esperaRepetir],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Settings {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings fora do SettingsProvider');
  return ctx;
}
