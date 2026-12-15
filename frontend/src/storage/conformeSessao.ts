import { temSessao } from './sessao';

/**
 * Repositório que, a cada chamada, usa a API se há login e o localStorage se não há.
 * As telas continuam conhecendo só a interface.
 */
export function conformeSessao<T extends object>(local: T, remoto: T): T {
  return new Proxy({} as T, {
    get(_, chave) {
      const alvo = temSessao() ? remoto : local;
      const valor = Reflect.get(alvo, chave);
      return typeof valor === 'function' ? valor.bind(alvo) : valor;
    },
  });
}
