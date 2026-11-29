import { describe, expect, test } from 'bun:test';
import { imdbLabel } from '../../src/client/catalog/use-imdb-rating.ts';

describe('imdbLabel', () => {
  test('formata com uma casa para caber na linha de metadados', () => {
    expect(imdbLabel(9)).toBe('IMDb 9.0');
    expect(imdbLabel(8.66)).toBe('IMDb 8.7');
  });
  test('sem nota real some da linha em vez de mostrar "IMDb 0.0"', () => {
    expect(imdbLabel(null)).toBeNull();
    expect(imdbLabel(0)).toBeNull();
    expect(imdbLabel(Number.NaN)).toBeNull();
  });
});
