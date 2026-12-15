/**
 * Preferências: instrumento, tema, tamanho da letra, "acompanhar acordes" e velocidade da
 * rolagem, e a repetição dela. A sanfona é sempre de 80 baixos.
 *
 * Sem login: localStorage, uma chave por preferência (as mesmas da fase 1).
 * Com login: /api/configuracoes. A conta pode ainda não ter preferências (`buscar` devolve
 * null); aí o app continua com as do aparelho.
 */
import { api, json } from './api';
import { conformeSessao } from './conformeSessao';

export type Tema = 'light' | 'dark';
export type Instrumento = 'violao' | 'sanfona';

export interface Configuracao {
  instrumento: Instrumento;
  baixos: 80;
  tema: Tema;
  tamanhoLetra: number;
  acompanhar: boolean;
  /** Posição do controle de velocidade da rolagem (0 a 5). */
  velocidade: number;
  /** "Repetir ao chegar no fim": a rolagem volta ao topo e recomeça. */
  repetir: boolean;
  /** Segundos parada no fim antes de voltar ao topo. */
  esperaRepetir: EsperaRepetir;
}

export const ESPERAS_REPETIR = [3, 5, 10] as const;
export type EsperaRepetir = (typeof ESPERAS_REPETIR)[number];
export const ESPERA_REPETIR_PADRAO: EsperaRepetir = 5;

/** Espera válida; qualquer outro valor vira o padrão. */
export function lerEspera(v: unknown): EsperaRepetir {
  return ESPERAS_REPETIR.find((e) => e === Number(v)) ?? ESPERA_REPETIR_PADRAO;
}

export interface ConfiguracoesRepository {
  buscar(): Promise<Configuracao | null>;
  salvar(c: Configuracao): Promise<void>;
}

export const CHAVES = {
  tema: 'cifrafole:tema',
  fonte: 'cifrafole:fonte',
  instrumento: 'cifrafole:instrumento',
  acompanhar: 'cifrafole:acompanhar',
  velocidade: 'cifrafole:velocidade',
  repetir: 'cifrafole:repetir',
  esperaRepetir: 'cifrafole:espera-repetir',
} as const;

export const FONT_MIN = 12;
export const FONT_MAX = 28;
export const FONT_DEFAULT = 17;
export const VELOCIDADE_PADRAO = 2;

/** Preferências guardadas no aparelho; o que não foi salvo vem com o padrão. */
export function configuracaoLocal(storage: Storage = window.localStorage, temaPadrao: Tema = 'light'): Configuracao {
  const tema = storage.getItem(CHAVES.tema);
  const fonte = Number(storage.getItem(CHAVES.fonte));
  const velocidade = Number(storage.getItem(CHAVES.velocidade) ?? NaN);
  return {
    instrumento: storage.getItem(CHAVES.instrumento) === 'violao' ? 'violao' : 'sanfona',
    baixos: 80,
    tema: tema === 'light' || tema === 'dark' ? tema : temaPadrao,
    tamanhoLetra: fonte >= FONT_MIN && fonte <= FONT_MAX ? fonte : FONT_DEFAULT,
    acompanhar: storage.getItem(CHAVES.acompanhar) === 'sim',
    velocidade: Number.isInteger(velocidade) && velocidade >= 0 && velocidade <= 5 ? velocidade : VELOCIDADE_PADRAO,
    repetir: storage.getItem(CHAVES.repetir) !== 'nao',
    esperaRepetir: lerEspera(storage.getItem(CHAVES.esperaRepetir)),
  };
}

export class LocalStorageConfiguracoesRepository implements ConfiguracoesRepository {
  constructor(private storage: Storage = window.localStorage) {}

  async buscar(): Promise<Configuracao | null> {
    return configuracaoLocal(this.storage);
  }

  async salvar(c: Configuracao): Promise<void> {
    this.storage.setItem(CHAVES.tema, c.tema);
    this.storage.setItem(CHAVES.fonte, String(c.tamanhoLetra));
    this.storage.setItem(CHAVES.instrumento, c.instrumento);
    this.storage.setItem(CHAVES.acompanhar, c.acompanhar ? 'sim' : 'nao');
    this.storage.setItem(CHAVES.velocidade, String(c.velocidade));
    this.storage.setItem(CHAVES.repetir, c.repetir ? 'sim' : 'nao');
    this.storage.setItem(CHAVES.esperaRepetir, String(c.esperaRepetir));
  }
}

export class ApiConfiguracoesRepository implements ConfiguracoesRepository {
  async buscar(): Promise<Configuracao | null> {
    // 204 (a conta ainda não tem preferências) chega como undefined.
    return (await api<Configuracao | undefined>('/api/configuracoes')) ?? null;
  }

  async salvar(c: Configuracao): Promise<void> {
    await api<Configuracao>('/api/configuracoes', json('PUT', c));
  }
}

/** Com login, as da conta; sem login, as do aparelho. */
export const configuracoesRepository: ConfiguracoesRepository = conformeSessao<ConfiguracoesRepository>(
  new LocalStorageConfiguracoesRepository(),
  new ApiConfiguracoesRepository(),
);
