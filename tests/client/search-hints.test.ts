import { describe, expect, test } from 'bun:test';
import { HINTS_MAX, hintScore, searchHints } from '../../src/client/catalog/search-hints.ts';

const LIBRARY = ['Horizonte Vermelho', 'O Último Farol', 'Maré Alta', 'Sinfonia da Meia-Noite', 'Códice Perdido', 'Constelação Zero'];

describe('hintScore', () => {
  test('erro de digitação numa palavra ainda acha o título', () => {
    expect(hintScore('Horizonte Vermelho', 'horizonte vermlho')).toBeGreaterThan(0);
    expect(hintScore('Horizonte Vermelho', 'horiznte')).toBeGreaterThan(0);
  });

  test('sem acento e com letras trocadas', () => {
    expect(hintScore('Códice Perdido', 'codcie perdido')).toBeGreaterThan(0);
    expect(hintScore('Maré Alta', 'mare alat')).toBeGreaterThan(0);
  });

  test('prefixo de palavra completa o nome', () => {
    expect(hintScore('Constelação Zero', 'constela')).toBeGreaterThan(0);
  });

  test('palavra que não parece com nenhuma derruba a sugestão', () => {
    expect(hintScore('Horizonte Vermelho', 'horizonte azul')).toBe(0);
    expect(hintScore('Maré Alta', 'zzzz')).toBe(0);
  });

  test('termo curto, vazio ou igual ao nome não sugere', () => {
    expect(hintScore('Maré Alta', 'ma')).toBe(0);
    expect(hintScore('Maré Alta', '   ')).toBe(0);
    expect(hintScore('Maré Alta', 'mare alta')).toBe(0);
  });

  test('palavra de até 3 letras precisa bater exata (não vira "qualquer coisa parecida")', () => {
    expect(hintScore('O Último Farol', 'um farol')).toBe(0);
  });
});

describe('searchHints', () => {
  test('o mais parecido vem primeiro e há teto', () => {
    expect(searchHints('horizonte vermlho', LIBRARY)).toEqual(['Horizonte Vermelho']);
    const many = Array.from({ length: 10 }, (_, i) => `Farol ${i}`);
    expect(searchHints('farol', many)).toHaveLength(HINTS_MAX);
  });

  test('acerto exato de palavra pesa mais que aproximado', () => {
    expect(searchHints('farol', ['Faról Norte', 'Fatol', 'O Último Farol'])[0]).not.toBe('Fatol');
  });

  test('repetidos sem caixa ou acento contam uma vez', () => {
    expect(searchHints('constela', ['Constelação Zero', 'constelacao zero', ' Constelação Zero '])).toEqual(['Constelação Zero']);
  });

  test('nada parecido: lista vazia', () => {
    expect(searchHints('xyzw', LIBRARY)).toEqual([]);
  });
});
