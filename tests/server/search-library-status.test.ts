import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { getDb, openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { withProfile } from '../../src/server/profiles/context.ts';
import { upsertLibraryEntry } from '../../src/server/repo/library.ts';
import { catalogKey, libraryStatusByKey } from '../../src/server/repo/library-status.ts';
import { upsertTitle } from '../../src/server/repo/titles.ts';
import { searchRoutes } from '../../src/server/routes/search.ts';

const originalFetch = globalThis.fetch;

beforeEach(() => resetDbForTests(openDb(':memory:')));
afterEach(() => {
  resetDbForTests();
  globalThis.fetch = originalFetch;
});

const archiveDocs = (ids: string[]) =>
  (async () =>
    new Response(JSON.stringify({ response: { docs: ids.map((identifier) => ({ identifier, title: identifier, year: 1950 })) } }), {
      status: 200,
    })) as unknown as typeof fetch;

describe('libraryStatusByKey', () => {
  test('devolve o status só do que está na biblioteca e separa filme de série com o mesmo id', async () => {
    const db = await getDb();
    const movie = upsertTitle(db, { source: 'tmdb', sourceId: '101', mediaType: 'movie', title: 'Filme' });
    upsertLibraryEntry(db, movie.id, { watchStatus: 'watched' });
    const map = libraryStatusByKey(db, [
      { source: 'tmdb', sourceId: '101', mediaType: 'movie' },
      { source: 'tmdb', sourceId: '101', mediaType: 'tv' },
      { source: 'tmdb', sourceId: '999', mediaType: 'movie' },
    ]);
    expect(map.get(catalogKey({ source: 'tmdb', sourceId: '101', mediaType: 'movie' }))).toBe('watched');
    expect(map.has(catalogKey({ source: 'tmdb', sourceId: '101', mediaType: 'tv' }))).toBe(false);
    expect(map.size).toBe(1);
  });

  test('lista vazia não consulta nada e não quebra', async () => {
    expect(libraryStatusByKey(await getDb(), []).size).toBe(0);
  });

  test('lotes grandes (mais ids que o limite de parâmetros) continuam achando o título', async () => {
    const db = await getDb();
    const t = upsertTitle(db, { source: 'archive', sourceId: 'item-1200', mediaType: 'movie', title: 'Item' });
    upsertLibraryEntry(db, t.id, { watchStatus: 'want' });
    const keys = Array.from({ length: 1500 }, (_, i) => ({ source: 'archive' as const, sourceId: `item-${i}`, mediaType: 'movie' as const }));
    expect(libraryStatusByKey(db, keys).get('archive:movie:item-1200')).toBe('want');
  });
});

describe('GET /api/search marca o que já está na biblioteca', () => {
  test('fonte única: o item da biblioteca vem com libraryStatus, os outros sem', async () => {
    const db = await getDb();
    const t = upsertTitle(db, { source: 'archive', sourceId: 'na-lista', mediaType: 'movie', title: 'Na lista' });
    upsertLibraryEntry(db, t.id, { watchStatus: 'watching' });
    globalThis.fetch = archiveDocs(['na-lista', 'fora-da-lista']);
    const body = await (await searchRoutes.request('/?q=status-fonte-unica&source=archive')).json();
    const byId = Object.fromEntries(body.results.map((r: { sourceId: string; libraryStatus?: string }) => [r.sourceId, r.libraryStatus]));
    expect(byId).toEqual({ 'na-lista': 'watching', 'fora-da-lista': undefined });
  });

  test('busca agregada também marca', async () => {
    const db = await getDb();
    const t = upsertTitle(db, { source: 'archive', sourceId: 'agregada-1', mediaType: 'movie', title: 'Agregada' });
    upsertLibraryEntry(db, t.id, { watchStatus: 'watched' });
    globalThis.fetch = archiveDocs(['agregada-1']);
    const body = await (await searchRoutes.request('/?q=status-agregada')).json();
    expect(body.results.find((r: { sourceId: string }) => r.sourceId === 'agregada-1')?.libraryStatus).toBe('watched');
  });

  test('o status é do perfil de quem busca: a lista de outra pessoa da casa não aparece', async () => {
    const db = await getDb();
    db.query("INSERT INTO profiles (id, name, created_at) VALUES ('outra', 'Outra', '2026-01-01')").run();
    const t = upsertTitle(db, { source: 'archive', sourceId: 'so-da-outra', mediaType: 'movie', title: 'Só da outra' });
    withProfile('outra', () => upsertLibraryEntry(db, t.id, { watchStatus: 'watched' }));
    globalThis.fetch = archiveDocs(['so-da-outra']);
    const body = await (await searchRoutes.request('/?q=status-outro-perfil&source=archive')).json();
    expect(body.results[0].libraryStatus).toBeUndefined();
  });
});
