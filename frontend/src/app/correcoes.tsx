/**
 * Correções de acordes carregadas para as telas, por instrumento (violão e sanfona
 * separados), com salvar e voltar ao automático. Os dados vêm de correcoesRepository.
 *
 * Uma correção vale para o acorde em qualquer música, também depois de transpor. Ela é
 * guardada pelo nome, mas a busca aceita o nome enarmônico (A#7 e Bb7, mesmo tipo e
 * mesmo baixo): a transposição pode escrever o mesmo acorde de outro jeito. Por isso há
 * no máximo uma correção por acorde e instrumento: salvar substitui a versão enarmônica.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import type { AccordionCorrection } from '../music/accordion';
import type { GuitarCorrection } from '../music/guitar';
import { grupoEnarmonico } from '../music/meusAcordes';
import {
  chaveCorrecao,
  correcoesRepository,
  type Correcao,
  type CorrecaoSanfona,
  type CorrecaoViolao,
  type InstrumentoCorrecao,
} from '../storage/correcoesRepository';

interface Correcoes {
  /** Correção da sanfona para o acorde, ou null (vale a regra automática). */
  daSanfona: (simbolo: string) => CorrecaoSanfona | null;
  /** Correção do violão para o acorde, ou null (vale a forma automática). */
  doViolao: (simbolo: string) => CorrecaoViolao | null;
  salvarSanfona: (simbolo: string, c: AccordionCorrection) => Promise<void>;
  salvarViolao: (simbolo: string, c: GuitarCorrection) => Promise<void>;
  voltarAoAutomatico: (instrumento: InstrumentoCorrecao, simbolo: string) => Promise<void>;
}

const CorrecoesContext = createContext<Correcoes | null>(null);

const chaveGrupo = (instrumento: InstrumentoCorrecao, simbolo: string) => `${instrumento}|${grupoEnarmonico(simbolo)}`;

/** Correção do acorde: pelo nome exato; senão, por um nome enarmônico. */
export function buscarCorrecao(
  lista: Correcao[],
  instrumento: InstrumentoCorrecao,
  simbolo: string,
): Correcao | null {
  const exata = chaveCorrecao(instrumento, simbolo);
  const grupo = chaveGrupo(instrumento, simbolo);
  let enarmonica: Correcao | null = null;
  for (const c of lista) {
    if (chaveCorrecao(c.instrumento, c.simbolo) === exata) return c;
    if (!enarmonica && chaveGrupo(c.instrumento, c.simbolo) === grupo) enarmonica = c;
  }
  return enarmonica;
}

export function CorrecoesProvider({ children }: { children: ReactNode }) {
  const [lista, setLista] = useState<Correcao[]>([]);

  useEffect(() => {
    let vivo = true;
    correcoesRepository
      .listar()
      .then((l) => {
        if (vivo) setLista(l);
      })
      .catch(() => {
        /* sem rede: vale a forma automática */
      });
    return () => {
      vivo = false;
    };
  }, []);

  /** Apaga a correção do acorde e as dos nomes enarmônicos dele, no mesmo instrumento. */
  const apagarGrupo = useCallback(async (instrumento: InstrumentoCorrecao, simbolo: string) => {
    const grupo = chaveGrupo(instrumento, simbolo);
    const atuais = await correcoesRepository.listar();
    const doGrupo = atuais.filter((c) => chaveGrupo(c.instrumento, c.simbolo) === grupo);
    for (const c of doGrupo) await correcoesRepository.apagar(c.instrumento, c.simbolo);
    return grupo;
  }, []);

  const salvar = useCallback(
    async (instrumento: InstrumentoCorrecao, simbolo: string, c: AccordionCorrection | GuitarCorrection) => {
      const grupo = await apagarGrupo(instrumento, simbolo);
      const salva =
        instrumento === 'violao'
          ? await correcoesRepository.salvar('violao', simbolo, c as GuitarCorrection)
          : await correcoesRepository.salvar('sanfona', simbolo, c as AccordionCorrection);
      setLista((l) => [...l.filter((x) => chaveGrupo(x.instrumento, x.simbolo) !== grupo), salva]);
    },
    [apagarGrupo],
  );

  const voltarAoAutomatico = useCallback(
    async (instrumento: InstrumentoCorrecao, simbolo: string) => {
      const grupo = await apagarGrupo(instrumento, simbolo);
      setLista((l) => l.filter((x) => chaveGrupo(x.instrumento, x.simbolo) !== grupo));
    },
    [apagarGrupo],
  );

  const value = useMemo<Correcoes>(
    () => ({
      daSanfona: (s) => buscarCorrecao(lista, 'sanfona', s) as CorrecaoSanfona | null,
      doViolao: (s) => buscarCorrecao(lista, 'violao', s) as CorrecaoViolao | null,
      salvarSanfona: (s, c) => salvar('sanfona', s, c),
      salvarViolao: (s, c) => salvar('violao', s, c),
      voltarAoAutomatico,
    }),
    [lista, salvar, voltarAoAutomatico],
  );
  return <CorrecoesContext.Provider value={value}>{children}</CorrecoesContext.Provider>;
}

export function useCorrecoes(): Correcoes {
  const ctx = useContext(CorrecoesContext);
  if (!ctx) throw new Error('useCorrecoes fora do CorrecoesProvider');
  return ctx;
}
