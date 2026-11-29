import { afterEach, describe, expect, mock, test } from 'bun:test';
import { loadInfo } from '../../src/client/calendar/calendar-info.ts';
import type { AgendaEntry } from '../../src/client/calendar/calendar-model.ts';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const entry = (titleSourceId: string) => ({ titleSource: 'tmdb', mediaType: 'tv', titleSourceId }) as AgendaEntry;

describe('ficha da agenda', () => {
  // O servidor só aceita id numérico: pedir com outro id só gerava 400 no console a cada cartão.
  test('id não numérico não vira pedido', async () => {
    const spy = mock(() => Promise.resolve(new Response('{}')));
    globalThis.fetch = spy as unknown as typeof fetch;
    expect(await loadInfo(entry('demo-mare-alta'))).toBeNull();
    expect(spy).not.toHaveBeenCalled();
  });

  test('id numérico pede a ficha', async () => {
    const spy = mock(() => Promise.resolve(new Response(JSON.stringify({ info: { origin: 'serie' } }), { headers: { 'Content-Type': 'application/json' } })));
    globalThis.fetch = spy as unknown as typeof fetch;
    await loadInfo(entry('1399'));
    expect(spy).toHaveBeenCalledTimes(1);
  });
});
