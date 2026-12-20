import { describe, expect, test } from 'bun:test';
import { easter, parseSeasonPref, seasonFor, seenToken } from '../../src/client/app/season.ts';

const on = (y: number, m: number, d: number) => seasonFor(new Date(y, m - 1, d))?.id ?? null;

describe('seasonFor', () => {
  test('Natal e a virada do ano cobrem a semana de festas sem buraco', () => {
    expect(on(2026, 12, 14)).toBeNull();
    expect(on(2026, 12, 15)).toBe('natal');
    expect(on(2026, 12, 26)).toBe('natal');
    expect(on(2026, 12, 27)).toBe('ano-novo');
    expect(on(2026, 12, 31)).toBe('ano-novo');
    expect(on(2027, 1, 1)).toBe('ano-novo-virada');
    expect(on(2027, 1, 3)).toBeNull();
  });

  test('Páscoa e Carnaval seguem o calendário móvel', () => {
    expect(easter(2026).getMonth()).toBe(3);
    expect(easter(2026).getDate()).toBe(5);
    expect(on(2026, 2, 14)).toBe('carnaval');
    expect(on(2026, 2, 17)).toBe('carnaval');
    expect(on(2026, 2, 18)).toBeNull();
    expect(on(2026, 4, 3)).toBe('pascoa');
    expect(on(2026, 4, 5)).toBe('pascoa');
  });

  test('Dia das Mães e dos Pais caem no segundo domingo', () => {
    expect(on(2026, 5, 10)).toBe('maes');
    expect(on(2026, 8, 9)).toBe('pais');
  });

  test('datas fixas e dias comuns', () => {
    expect(on(2026, 10, 31)).toBe('halloween');
    expect(on(2026, 6, 24)).toBe('junina');
    expect(on(2026, 9, 7)).toBe('independencia');
    expect(on(2026, 3, 20)).toBeNull();
  });
});

test('desligar vale só com "off"; lixo no storage mantém ligado', () => {
  expect(parseSeasonPref('off')).toBe(false);
  expect(parseSeasonPref(null)).toBe(true);
  expect(parseSeasonPref('x')).toBe(true);
});

test('a saudação se repete só no ano seguinte', () => {
  const s = seasonFor(new Date(2026, 11, 20));
  expect(s && seenToken(s, new Date(2026, 11, 20))).toBe('natal:2026');
  expect(s && seenToken(s, new Date(2027, 11, 20))).toBe('natal:2027');
});
