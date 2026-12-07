import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { boardsOf } from '../../src/server/providers/stremio/boards.ts';
import { cachedAddonJson, clearAddonCache, MAX_STALE_MS, staleFromBody } from '../../src/server/providers/stremio/cache.ts';
import { setAddonFetch } from '../../src/server/providers/stremio/client.ts';
import { parseManifest } from '../../src/server/providers/stremio/protocol.ts';
import { resetAddonStatusCache } from '../../src/server/providers/stremio/status.ts';
import { stremioRoutes } from '../../src/server/routes/stremio.ts';
import { setHostResolver } from '../../src/server/subtitles/load.ts';

/**
 * Formato real do manifest do Cinemeta: catálogo com `genre` obrigatório, catálogos internos que
 * exigem ids do app do Stremio e o `staleError` que o Torrentio publica.
 */
const MANIFEST_URL = 'https://addon.example.com/manifest.json';
const BASE = 'https://addon.example.com';
const base = {
  id: 'org.example.real',
  name: 'Real',
  version: '1.0.0',
  types: ['movie', 'series'],
  resources: ['catalog', 'meta'],
};
const cinemetaLike = {
  ...base,
  catalogs: [
    { type: 'movie', id: 'top', name: 'Popular', extra: [{ name: 'genre', options: ['Action'] }, { name: 'search' }, { name: 'skip' }] },
    { type: 'movie', id: 'year', name: 'New', extra: [{ name: 'genre', isRequired: true, options: ['2026', '2025'] }, { name: 'skip' }] },
    { type: 'series', id: 'last-videos', name: 'Last videos', extra: [{ name: 'lastVideosIds', isRequired: true }] },
    { type: 'series', id: 'find', name: 'Find', extra: [{ name: 'search', isRequired: true }] },
    { type: 'movie', id: 'broken', name: 'No options', extra: [{ name: 'genre', isRequired: true }] },
    { type: 'movie', id: 'legacy', name: 'Legacy', extraSupported: ['genre'], extraRequired: ['calendarVideosIds'] },
  ],
};

const json = (body: unknown, status = 200, headers: Record<string, string> = {}): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });

describe('catálogos com filtro obrigatório (isRequired)', () => {
  const parsed = parseManifest(cinemetaLike);

  test('catálogo que exige id interno do Stremio some; gênero obrigatório sem opções também', () => {
    expect(parsed.catalogs.map((c) => c.id)).toEqual(['top', 'year', 'find']);
  });

  test('gênero e busca obrigatórios ficam marcados', () => {
    expect(parsed.catalogs.find((c) => c.id === 'year')).toMatchObject({ genreRequired: true, searchRequired: false });
    expect(parsed.catalogs.find((c) => c.id === 'find')).toMatchObject({ genreRequired: false, searchRequired: true });
  });

  test('catálogo só de busca não vira trilho em Descobrir; o de gênero obrigatório vira, marcado', () => {
    const addon = { id: 'a', manifestUrl: MANIFEST_URL, baseUrl: BASE, manifest: parsed, addedAt: '', enabled: true };
    const boards = boardsOf([addon]);
    expect(boards.map((b) => b.catalogId)).toEqual(['top', 'year']);
    expect(boards[1]?.genreRequired).toBe(true);
  });
});

describe('rota do catálogo com filtro obrigatório', () => {
  let calls: string[] = [];
  beforeEach(() => {
    resetDbForTests(openDb(':memory:'));
    setHostResolver(async () => ['93.184.216.34']);
    resetAddonStatusCache();
    calls = [];
    setAddonFetch(async (url) => {
      calls.push(url);
      return url === MANIFEST_URL ? json(cinemetaLike) : json({ metas: [] });
    });
  });
  afterEach(() => {
    setAddonFetch();
    setHostResolver();
    resetDbForTests();
  });
  const install = async () =>
    ((await (await stremioRoutes.request('/addons', { method: 'POST', body: JSON.stringify({ url: MANIFEST_URL }), headers: { 'content-type': 'application/json' } })).json()) as { id: string }).id;

  test('sem gênero, usa o primeiro que o catálogo declara (o addon devolveria vazio sem ele)', async () => {
    const id = await install();
    expect((await stremioRoutes.request(`/addons/${id}/catalog/movie/year`)).status).toBe(200);
    expect(calls).toContain(`${BASE}/catalog/movie/year/genre=2026.json`);
  });

  test('catálogo só de busca sem termo responde lista vazia sem chamar o addon', async () => {
    const id = await install();
    const before = calls.length;
    const res = await stremioRoutes.request(`/addons/${id}/catalog/series/find`);
    expect(await res.json()).toEqual({ items: [] });
    expect(calls).toHaveLength(before);
  });

  test('abrir o status guarda o manifest novo que o addon publicou', async () => {
    const id = await install();
    const updated = { ...cinemetaLike, version: '2.0.0' };
    setAddonFetch(async () => json(updated));
    expect((await (await stremioRoutes.request(`/addons/${id}/status`)).json()) as unknown).toEqual({ ok: true, error: null });
    const list = (await (await stremioRoutes.request('/addons')).json()) as { addons: Array<{ version: string }> };
    expect(list.addons[0]?.version).toBe('2.0.0');
  });
});

describe('reserva quando o addon cai (staleError)', () => {
  afterEach(() => clearAddonCache());

  test('staleError do corpo é lido em segundos e limitado', () => {
    expect(staleFromBody({ staleError: 120 })).toBe(120_000);
    expect(staleFromBody({ staleError: 604_800 })).toBe(MAX_STALE_MS);
    expect(staleFromBody({})).toBe(0);
    expect(staleFromBody({ staleError: -1 })).toBe(0);
  });

  test('com staleError, a última resposta boa sai no lugar do erro; sem ele o erro passa', async () => {
    let now = 0;
    let fail = false;
    const fetchJson = async () => {
      if (fail) throw new Error('addon fora do ar');
      return { cacheMaxAge: 10, staleError: 600, v: 1 };
    };
    const opts = { now: () => now };
    await cachedAddonJson('https://a.example/x.json', fetchJson, opts);
    now += 60_000;
    fail = true;
    expect(await cachedAddonJson('https://a.example/x.json', fetchJson, opts)).toMatchObject({ v: 1 });
    // passou do TTL + reserva: o erro volta
    now += 11 * 60_000;
    await expect(cachedAddonJson('https://a.example/x.json', fetchJson, opts)).rejects.toThrow('fora do ar');
  });

  test('sem staleError o erro nunca é escondido', async () => {
    let now = 0;
    let fail = false;
    const fetchJson = async () => {
      if (fail) throw new Error('boom');
      return { cacheMaxAge: 10 };
    };
    await cachedAddonJson('https://b.example/x.json', fetchJson, { now: () => now });
    now += 20_000;
    fail = true;
    await expect(cachedAddonJson('https://b.example/x.json', fetchJson, { now: () => now })).rejects.toThrow('boom');
  });
});

describe('limite do addon (429/503)', () => {
  beforeEach(() => {
    resetDbForTests(openDb(':memory:'));
    setHostResolver(async () => ['93.184.216.34']);
  });
  afterEach(() => {
    setAddonFetch();
    setHostResolver();
    resetDbForTests();
  });

  test('429 com Retry-After tenta de novo uma vez e entrega a resposta boa', async () => {
    let n = 0;
    setAddonFetch(async () => (++n === 1 ? json({}, 429, { 'retry-after': '0' }) : json(cinemetaLike)));
    const res = await stremioRoutes.request('/addons', { method: 'POST', body: JSON.stringify({ url: MANIFEST_URL }), headers: { 'content-type': 'application/json' } });
    expect(res.status).toBe(201);
    expect(n).toBe(2);
  });

  test('falha persistente tenta só duas vezes e vira 502 com mensagem fixa', async () => {
    let n = 0;
    setAddonFetch(async () => {
      n++;
      return json({}, 503, { 'retry-after': '0' });
    });
    const res = await stremioRoutes.request('/addons', { method: 'POST', body: JSON.stringify({ url: MANIFEST_URL }), headers: { 'content-type': 'application/json' } });
    expect(res.status).toBe(502);
    expect(n).toBe(2);
  });
});
