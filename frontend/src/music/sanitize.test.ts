import { describe, expect, it } from 'vitest';
import { sanitize } from './sanitize';

describe('sanitize', () => {
  it('remove zero-width space, BOM, word joiner e soft hyphen', () => {
    const { text, cleaned } = sanitize('﻿C​  C4⁠  G­');
    expect(text).toBe('C  C4  G');
    expect(cleaned).toBe(4);
  });

  it('troca NBSP e outros espaços especiais por espaço comum, mantendo a coluna', () => {
    const { text, cleaned } = sanitize('F7M/C   C');
    expect(text).toBe('F7M/C   C');
    expect(text.indexOf('C', 5)).toBe(8);
    expect(cleaned).toBe(3);
  });

  it('normaliza quebras de linha do Windows e tira espaços no fim', () => {
    expect(sanitize('C   \r\nletra  \r\n').text).toBe('C\nletra');
  });

  it('expande tabulação para espaços', () => {
    expect(sanitize('C\tG').text).toBe('C   G');
  });

  it('junta acentos compostos numa letra só (uma coluna por letra)', () => {
    const { text } = sanitize('graça é bom'); // "é" composto
    expect(text).toBe('graça é bom');
    expect(text.length).toBe(11);
  });

  it('tira linhas vazias do começo e do fim', () => {
    expect(sanitize('\n\n[Intro]\nC\n\n\n').text).toBe('[Intro]\nC');
  });
});
