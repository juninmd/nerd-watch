import { afterEach, describe, expect, test } from 'bun:test';
import { getJson, isAbortError } from '../../src/client/api/http.ts';

const realFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = realFetch;
});

const stubFetch = (init: { status?: number; body?: unknown }) => {
  let seen: RequestInit | undefined;
  globalThis.fetch = (async (_url: string | URL | Request, options?: RequestInit) => {
    seen = options;
    return new Response(JSON.stringify(init.body ?? {}), {
      status: init.status ?? 200,
      headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;
  return () => seen;
};

describe('getJson', () => {
  test('repassa o AbortSignal e devolve o JSON tipado', async () => {
    const request = stubFetch({ body: { ok: 1 } });
    const ctrl = new AbortController();
    await expect(getJson<{ ok: number }>('/api/x', ctrl.signal)).resolves.toEqual({ ok: 1 });
    expect(request()?.signal).toBe(ctrl.signal);
  });

  test('sem signal não inventa opções de fetch', async () => {
    const request = stubFetch({ body: { ok: 1 } });
    await getJson('/api/x');
    expect(request()).toBeUndefined();
  });
});

describe('isAbortError', () => {
  test('reconhece o cancelamento onde ele nasce', () => {
    expect(isAbortError(new DOMException('cancelado', 'AbortError'))).toBe(true);
    expect(isAbortError(Object.assign(new Error('cancelado'), { name: 'AbortError' }))).toBe(true);
    expect(isAbortError({ name: 'AbortError' })).toBe(true);
  });

  test('falha real não vira cancelamento silencioso', () => {
    expect(isAbortError(new Error('servidor parado'))).toBe(false);
    expect(isAbortError(new TypeError('rede caiu'))).toBe(false);
    expect(isAbortError(null)).toBe(false);
    expect(isAbortError(undefined)).toBe(false);
    expect(isAbortError('AbortError')).toBe(false);
  });
});
