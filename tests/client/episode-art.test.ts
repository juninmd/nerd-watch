import { expect, test } from 'bun:test';
import { releasedLabel } from '../../src/client/addons/episode-art.ts';

test('releasedLabel formata a data sem escorregar de dia pelo fuso e ignora valor ruim', () => {
  expect(releasedLabel('2021-01-12')).toContain('2021');
  expect(releasedLabel('2021-01-12')).toContain('12');
  expect(releasedLabel(null)).toBe('');
  expect(releasedLabel('ontem')).toBe('');
});
