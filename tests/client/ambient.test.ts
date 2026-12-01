import { describe, expect, test } from 'bun:test';
import { ambientValue } from '../../src/client/app/ambient.ts';

describe('ambientValue', () => {
  test('sem arte o fundo some, para a imagem de uma tela não vazar para outra', () => {
    expect(ambientValue(null)).toBe('none');
    expect(ambientValue('')).toBe('none');
  });

  // A URL vem de catálogo de terceiros: aspas e barra não podem escapar do `url("...")`.
  test('escapa aspas e barra invertida da URL', () => {
    expect(ambientValue('https://x/a".jpg')).toBe('url("https://x/a\\".jpg")');
  });
});
