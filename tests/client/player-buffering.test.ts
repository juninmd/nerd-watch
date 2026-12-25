import { describe, expect, test } from 'bun:test';
import { isBuffering } from '../../src/client/player/player-buffering.ts';

const v = (over: Partial<Parameters<typeof isBuffering>[0]> = {}) => ({ seeking: false, readyState: 4, paused: false, ended: false, networkState: 2, ...over });

describe('isBuffering', () => {
  test('tocando sem dados à frente espera dados', () => {
    expect(isBuffering(v({ readyState: 2 }))).toBe(true);
  });
  test('salto em andamento conta, mesmo com dados', () => {
    expect(isBuffering(v({ seeking: true }))).toBe(true);
  });
  test('tocando com dados, pausado ou terminado não está carregando', () => {
    expect(isBuffering(v())).toBe(false);
    expect(isBuffering(v({ paused: true, readyState: 1 }))).toBe(false);
    expect(isBuffering(v({ ended: true, seeking: true }))).toBe(false);
  });
  test('sem fonte não há o que esperar', () => {
    expect(isBuffering(v({ readyState: 0, networkState: 3 }))).toBe(false);
  });
});
