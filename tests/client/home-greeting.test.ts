import { describe, expect, test } from 'bun:test';
import { greetingFor, homeDigest, todayLabel } from '../../src/client/home/home-greeting.ts';

describe('cabeçalho do início', () => {
  test('cumprimento acompanha a hora local', () => {
    expect(greetingFor(0)).toBe('Boa madrugada');
    expect(greetingFor(4)).toBe('Boa madrugada');
    expect(greetingFor(5)).toBe('Bom dia');
    expect(greetingFor(11)).toBe('Bom dia');
    expect(greetingFor(12)).toBe('Boa tarde');
    expect(greetingFor(17)).toBe('Boa tarde');
    expect(greetingFor(18)).toBe('Boa noite');
    expect(greetingFor(23)).toBe('Boa noite');
  });

  test('data por extenso em pt-BR', () => {
    expect(todayLabel(new Date(2026, 10, 30, 12))).toBe('segunda-feira, 30 de novembro');
  });

  // O resumo é o que a pessoa lê antes de qualquer cartão: não pode virar uma frase vazia quando as listas estão zeradas.
  test('resumo concatena o que existe e nunca fica em branco', () => {
    expect(homeDigest(3, 8)).toBe('3 em andamento · 8 na fila');
    expect(homeDigest(0, 5)).toBe('5 na fila');
    expect(homeDigest(2, 0)).toBe('2 em andamento');
    expect(homeDigest(0, 0)).toBe('nada em andamento');
  });
});
