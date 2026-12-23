import type { Database } from 'bun:sqlite';
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { Hono } from 'hono';
import { openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { kidsSafeTmdb, kidsSafeTvmaze } from '../../src/server/profiles/kids.ts';
import { exportBackup, importBackup } from '../../src/server/repo/backup.ts';
import { createProfile, listProfileRows } from '../../src/server/repo/profiles.ts';
import { profileScope, profilesRoutes } from '../../src/server/routes/profiles.ts';
import { searchRoutes } from '../../src/server/routes/search.ts';

const originalFetch = globalThis.fetch;
let db: Database;

beforeEach(() => {
  db = openDb(':memory:');
  resetDbForTests(db);
});
afterEach(() => {
  resetDbForTests();
  globalThis.fetch = originalFetch;
});

const app = new Hono();
app.use('/api/*', profileScope);
app.route('/api/profiles', profilesRoutes);
app.route('/api/search', searchRoutes);
const as = (profile: string | null, path: string, init: RequestInit = {}) =>
  app.request(path, { ...init, headers: { ...(init.headers as Record<string, string>), ...(profile ? { 'X-NW-Profile': profile } : {}) } });
const body = (method: string, data: unknown): RequestInit => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });

const show = (id: number, name: string, genres: string[]) => ({ score: 1, show: { id, name, premiered: '2020-01-01', image: null, rating: { average: 7 }, genres } });

const fakeSources = (asked: string[] = []) => {
  globalThis.fetch = (async (url: string | URL) => {
    const u = String(url);
    asked.push(u);
    if (u.includes('tvmaze.com')) {
      return new Response(
        JSON.stringify([
          show(1, 'Bluey', ['Children', 'Family']),
          show(2, 'Monstros da Noite', ['Horror', 'Family']),
          show(3, 'Rick e Morty', ['Comedy', 'Science-Fiction']),
        ]),
      );
    }
    if (u.includes('archive.org')) return new Response(JSON.stringify({ response: { docs: [{ identifier: 'velho', title: 'Filme Antigo', year: 1930 }] } }));
    return new Response('[]');
  }) as unknown as typeof fetch;
};

describe('gêneros que o perfil infantil aceita', () => {
  test('família ou infantil entra; animação sozinha, terror ou crime não', () => {
    expect(kidsSafeTmdb([16, 10751, 35])).toBe(true);
    expect(kidsSafeTmdb([10762])).toBe(true);
    expect(kidsSafeTmdb([16, 35])).toBe(false);
    expect(kidsSafeTmdb([10751, 27])).toBe(false);
    expect(kidsSafeTmdb(undefined)).toBe(false);
    expect(kidsSafeTvmaze(['Children'])).toBe(true);
    expect(kidsSafeTvmaze(['Family', 'Crime'])).toBe(false);
    expect(kidsSafeTvmaze([])).toBe(false);
  });
});

describe('perfil infantil na API', () => {
  test('cria infantil, desliga e liga de novo; o principal não pode ser infantil', async () => {
    const res = await as(null, '/api/profiles', body('POST', { name: 'Leo', kids: true }));
    expect(res.status).toBe(201);
    const leo = (await res.json()) as { id: string; kids: boolean };
    expect(leo.kids).toBe(true);
    expect(((await (await as(null, `/api/profiles/${leo.id}`, body('PATCH', { kids: false }))).json()) as { kids: boolean }).kids).toBe(false);
    expect(((await (await as(null, `/api/profiles/${leo.id}`, body('PATCH', { kids: true }))).json()) as { kids: boolean }).kids).toBe(true);
    expect((await as(null, '/api/profiles/default', body('PATCH', { kids: true }))).status).toBe(400);
    expect((await as(null, '/api/profiles', body('POST', { name: 'X', kids: 'sim' }))).status).toBe(400);
  });

  test('a busca do perfil infantil só traz família e infantil, sem Archive nem addons', async () => {
    const leo = createProfile(db, { name: 'Leo', kids: true });
    const asked: string[] = [];
    fakeSources(asked);
    const kids = (await (await as(leo.id, '/api/search?q=busca-infantil-teste')).json()) as { results: Array<{ title: string; source: string }>; kids: boolean; addonResults: unknown[] };
    expect(kids.kids).toBe(true);
    expect(kids.results.map((r) => r.title)).toEqual(['Bluey']);
    expect(kids.addonResults).toEqual([]);
    expect(asked.some((u) => u.includes('archive.org'))).toBe(false);

    const grown = (await (await as(null, '/api/search?q=busca-infantil-teste')).json()) as { results: Array<{ title: string }>; kids: boolean };
    expect(grown.kids).toBe(false);
    expect(grown.results.map((r) => r.title).sort()).toEqual(['Bluey', 'Filme Antigo', 'Monstros da Noite', 'Rick e Morty']);
  });

  test('pedir uma fonte sem gênero no perfil infantil volta vazio sem tocar a rede', async () => {
    const leo = createProfile(db, { name: 'Leo', kids: true });
    const asked: string[] = [];
    fakeSources(asked);
    for (const source of ['archive', 'anilist', 'addons']) {
      const res = (await (await as(leo.id, `/api/search?q=fonte-${source}&source=${source}`)).json()) as { results: unknown[]; addonResults: unknown[] };
      expect(res.results).toEqual([]);
      expect(res.addonResults).toEqual([]);
    }
    expect(asked).toEqual([]);
    expect(((await (await as(leo.id, '/api/search/suggest?q=blu')).json()) as { suggestions: unknown[] }).suggestions).toEqual([]);
  });
});

describe('backup', () => {
  test('o perfil infantil sai e volta no backup', () => {
    createProfile(db, { name: 'Leo', kids: true });
    const backup = exportBackup(db);
    const other = openDb(':memory:');
    importBackup(other, backup);
    expect(listProfileRows(other).map((p) => [p.name, p.kids])).toEqual([
      ['Principal', 0],
      ['Leo', 1],
    ]);
  });
});
