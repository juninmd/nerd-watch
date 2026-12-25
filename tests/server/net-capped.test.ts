import { describe, expect, test } from 'bun:test';
import { readBodyCapped, TooManyChunksError } from '../../src/server/net/capped.ts';
import { fetchHeaders } from '../../src/server/net/fetch.ts';
import { readCapped, readTextLimited } from '../../src/server/providers/sources/http.ts';

const enc = new TextEncoder();

/** Stream que entrega os pedaços dados, um por leitura. */
const chunked = (parts: string[]) => ({
  body: new ReadableStream<Uint8Array>({
    start(ctrl) {
      for (const p of parts) ctrl.enqueue(enc.encode(p));
      ctrl.close();
    },
  }),
});

const decode = (b: Uint8Array | null) => (b === null ? null : new TextDecoder().decode(b));

describe('readBodyCapped', () => {
  test('abaixo do teto e exatamente no teto devolvem tudo', async () => {
    expect(decode(await readBodyCapped(new Response('abc'), 10))).toBe('abc');
    expect(decode(await readBodyCapped(new Response(chunked(['ab', 'cd']).body), 4))).toBe('abcd');
  });

  test('acima do teto cancela o stream e devolve null', async () => {
    // Stream sem fim: se o teto não cancelasse, a leitura nunca terminaria.
    let cancelled = false;
    const endless = new ReadableStream<Uint8Array>({
      pull: (ctrl) => ctrl.enqueue(enc.encode('abc')),
      cancel: () => {
        cancelled = true;
      },
    });
    expect(await readBodyCapped(new Response(endless), 4)).toBeNull();
    expect(cancelled).toBe(true);
  });

  test('Content-Length declarado acima do teto devolve null sem ler', async () => {
    const res = new Response('x', { headers: { 'content-length': '999' } });
    expect(await readBodyCapped(res, 10)).toBeNull();
  });

  test('Content-Length mentindo para menos: o laço confere o que chegou', async () => {
    const { body } = chunked(['0123456789', '0123456789']);
    const res = new Response(body, { headers: { 'content-length': '3' } });
    expect(await readBodyCapped(res, 12)).toBeNull();
  });

  test('vazio e sem corpo viram Uint8Array(0)', async () => {
    expect((await readBodyCapped(new Response(''), 10))?.byteLength).toBe(0);
    expect((await readBodyCapped(new Response(null), 10))?.byteLength).toBe(0);
  });

  test('funciona com Request (corpo de formulário)', async () => {
    const req = new Request('http://x/', { method: 'POST', body: 'token=abc' });
    expect(decode(await readBodyCapped(req, 100))).toBe('token=abc');
    expect(await readBodyCapped(new Request('http://x/', { method: 'POST', body: 'a'.repeat(101) }), 100)).toBeNull();
  });

  test('erro no meio do stream sobe para quem chamou', async () => {
    const body = new ReadableStream<Uint8Array>({
      pull(ctrl) {
        ctrl.error(new Error('caiu'));
      },
    });
    await expect(readBodyCapped(new Response(body), 10)).rejects.toThrow('caiu');
  });

  test('pedaços demais param a leitura', async () => {
    const { body } = chunked(['a', 'b', 'c', 'd']);
    await expect(readBodyCapped(new Response(body), 100, 2)).rejects.toBeInstanceOf(TooManyChunksError);
  });
});

describe('embrulhos mantêm a semântica de antes', () => {
  test('readCapped: null para vazio, teto e queda', async () => {
    expect(await readCapped(new Response(''), 10)).toBeNull();
    expect(await readCapped(new Response('abcdef'), 3)).toBeNull();
    const broken = new ReadableStream<Uint8Array>({ pull: (ctrl) => ctrl.error(new Error('x')) });
    expect(await readCapped(new Response(broken), 10)).toBeNull();
    expect(decode(await readCapped(new Response('ok'), 10))).toBe('ok');
  });

  test('readTextLimited: erro ao passar do teto, texto vazio sem corpo', async () => {
    await expect(readTextLimited(new Response('abcdef'), 3)).rejects.toThrow('resposta grande demais');
    expect(await readTextLimited(new Response(null), 3)).toBe('');
    expect(await readTextLimited(new Response('olá'), 10)).toBe('olá');
  });
});

describe('fetchHeaders', () => {
  const capture = () => {
    const seen: RequestInit[] = [];
    const doFetch = async (_input: string, init?: RequestInit) => {
      seen.push(init ?? {});
      return new Response('ok');
    };
    return { seen, doFetch };
  };

  test('sem init.redirect usa manual', async () => {
    const { seen, doFetch } = capture();
    await fetchHeaders(doFetch, 'https://example.test/', { headers: { Range: 'bytes=0-1' } }, 1000);
    expect(seen[0]?.redirect).toBe('manual');
    expect(seen[0]?.signal).toBeInstanceOf(AbortSignal);
  });

  test('redirect explícito é respeitado', async () => {
    const { seen, doFetch } = capture();
    await fetchHeaders(doFetch, 'https://example.test/', { redirect: 'follow' }, 1000);
    await fetchHeaders(doFetch, 'https://example.test/', { redirect: 'error' }, 1000);
    expect(seen.map((i) => i.redirect)).toEqual(['follow', 'error']);
  });

  test('o tempo limite vale só até os cabeçalhos', async () => {
    let signal: AbortSignal | undefined;
    const doFetch = async (_input: string, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Response('ok');
    };
    await fetchHeaders(doFetch, 'https://example.test/', {}, 5);
    await Bun.sleep(20);
    expect(signal?.aborted).toBe(false);
  });
});
