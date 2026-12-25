import { describe, expect, test } from 'bun:test';
import { getQueueOrder, QUEUE_ORDER_OPTIONS, setQueueOrder } from '../../src/client/player/player-prefs.ts';

describe('ordem da fila', () => {
  test('o menu oferece episódios e a escolha fica gravada; valor desconhecido volta ao padrão', () => {
    expect(QUEUE_ORDER_OPTIONS.map((o) => o.value)).toEqual(['newest', 'oldest', 'episodes', 'name', 'name-desc', 'shortest', 'longest']);
    const saved = new Map<string, string>();
    const original = globalThis.localStorage;
    globalThis.localStorage = { getItem: (k: string) => saved.get(k) ?? null, setItem: (k: string, v: string) => void saved.set(k, v) } as Storage;
    try {
      setQueueOrder('episodes');
      expect(getQueueOrder()).toBe('episodes');
      saved.set('nw.player.order', 'lixo');
      expect(getQueueOrder()).toBe('newest');
    } finally {
      globalThis.localStorage = original;
    }
  });
});
