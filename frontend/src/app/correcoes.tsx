/**
 * Correções de acordes carregadas para as telas: um mapa por nome de acorde,
 * com salvar e voltar ao automático. Os dados vêm de correcoesRepository.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AccordionCorrection } from '../music/accordion';
import { chaveAcorde, correcoesRepository, type Correcao } from '../storage/correcoesRepository';

interface Correcoes {
  /** Correção do acorde, ou null (vale a regra automática). */
  doAcorde: (simbolo: string) => Correcao | null;
  salvar: (simbolo: string, c: AccordionCorrection) => Promise<void>;
  voltarAoAutomatico: (simbolo: string) => Promise<void>;
}

const CorrecoesContext = createContext<Correcoes | null>(null);

export function CorrecoesProvider({ children }: { children: ReactNode }) {
  const [mapa, setMapa] = useState<Record<string, Correcao>>({});

  useEffect(() => {
    let vivo = true;
    correcoesRepository.listar().then((lista) => {
      if (vivo) setMapa(Object.fromEntries(lista.map((c) => [c.simbolo, c])));
    });
    return () => {
      vivo = false;
    };
  }, []);

  const salvar = useCallback(async (simbolo: string, c: AccordionCorrection) => {
    const salva = await correcoesRepository.salvar(simbolo, c);
    setMapa((m) => ({ ...m, [salva.simbolo]: salva }));
  }, []);

  const voltarAoAutomatico = useCallback(async (simbolo: string) => {
    await correcoesRepository.apagar(simbolo);
    setMapa((m) => {
      const n = { ...m };
      delete n[chaveAcorde(simbolo)];
      return n;
    });
  }, []);

  const value = useMemo<Correcoes>(
    () => ({ doAcorde: (s) => mapa[chaveAcorde(s)] ?? null, salvar, voltarAoAutomatico }),
    [mapa, salvar, voltarAoAutomatico],
  );
  return <CorrecoesContext.Provider value={value}>{children}</CorrecoesContext.Provider>;
}

export function useCorrecoes(): Correcoes {
  const ctx = useContext(CorrecoesContext);
  if (!ctx) throw new Error('useCorrecoes fora do CorrecoesProvider');
  return ctx;
}
