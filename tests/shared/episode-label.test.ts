import { expect, test } from 'bun:test';
import { episodeLabel } from '../../src/shared/episode-label.ts';

test('especial (temporada 0) tem nome; temporada comum segue o formato do lugar', () => {
  expect(episodeLabel(0, 1)).toBe('Especial 1');
  expect(episodeLabel(0, 1, 'T0 E1')).toBe('Especial 1');
  expect(episodeLabel(2, 7)).toBe('T2 · Ep 7');
  expect(episodeLabel(2, 7, 'T2E7')).toBe('T2E7');
});
