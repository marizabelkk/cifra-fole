/**
 * Limpeza do texto colado (RF02).
 *
 * Sites de cifra costumam colocar caracteres invisíveis no meio do texto
 * (zero-width space, BOM, NBSP...). Eles quebram o reconhecimento de acordes
 * e desalinham a cifra, então são tratados antes de qualquer outra coisa.
 */

/** Caracteres que simplesmente somem: não ocupam espaço na tela. */
const ZERO_WIDTH = /[​‌‍⁠﻿­᠎]/g;

/** Espaços "especiais" que viram espaço comum (ocupam uma coluna). */
const ODD_SPACES = /[  -   　]/g;

/** Caracteres de controle (exceto \n e \t, tratados à parte). */
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

const TAB_SIZE = 4;

export interface SanitizeResult {
  text: string;
  /** Quantos caracteres invisíveis ou estranhos foram removidos ou trocados. */
  cleaned: number;
}

function expandTabs(line: string): string {
  if (!line.includes('\t')) return line;
  let out = '';
  for (const ch of line) {
    if (ch === '\t') {
      const spaces = TAB_SIZE - (out.length % TAB_SIZE);
      out += ' '.repeat(spaces);
    } else {
      out += ch;
    }
  }
  return out;
}

export function sanitize(input: string): SanitizeResult {
  let cleaned = 0;
  let text = input.replace(/\r\n?/g, '\n');

  text = text.replace(ZERO_WIDTH, () => {
    cleaned++;
    return '';
  });
  text = text.replace(ODD_SPACES, () => {
    cleaned++;
    return ' ';
  });
  text = text.replace(CONTROL, () => {
    cleaned++;
    return '';
  });

  // Normaliza acentos compostos (ex.: "a" + acento combinante) para a forma
  // de um só caractere, para que cada letra ocupe exatamente uma coluna.
  text = text.normalize('NFC');

  const lines = text.split('\n').map((l) => expandTabs(l).replace(/\s+$/, ''));

  // Tira linhas vazias do começo e do fim.
  while (lines.length && lines[0] === '') lines.shift();
  while (lines.length && lines[lines.length - 1] === '') lines.pop();

  return { text: lines.join('\n'), cleaned };
}
