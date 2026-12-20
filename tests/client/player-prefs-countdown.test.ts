import { describe, expect, test } from 'bun:test';
import { DEFAULT_COUNTDOWN, parseCountdown } from '../../src/client/player/player-prefs.ts';

describe('contagem do próximo episódio', () => {
  test('aceita só as opções do menu; o resto volta ao padrão', () => {
    expect(parseCountdown('3')).toBe(3);
    expect(parseCountdown('15')).toBe(15);
    for (const bad of [null, '', '0', '99', 'abc']) expect(parseCountdown(bad)).toBe(DEFAULT_COUNTDOWN);
  });
});
