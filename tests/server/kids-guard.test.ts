import type { Database } from 'bun:sqlite';
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { Hono } from 'hono';
import { config } from '../../src/server/config/config.ts';
import { openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { withProfile } from '../../src/server/profiles/context.ts';
import { KIDS_HIDDEN, kidsEmpty } from '../../src/server/profiles/kids-guard.ts';
import { upsertLibraryEntry } from '../../src/server/repo/library.ts';
import { createProfile } from '../../src/server/repo/profiles.ts';
import { upsertTitle } from '../../src/server/repo/titles.ts';
import { archiveRoutes } from '../../src/server/routes/archive.ts';
import { profileScope } from '../../src/server/routes/profiles.ts';
import { recommendationRoutes } from '../../src/server/routes/recommendations.ts';

const originalFetch = globalThis.fetch;
const realKey = config.tmdb.apiKey;
let db: Database;

beforeEach(() => {
  db = openDb(':memory:');
  resetDbForTests(db);
});
afterEach(() => {
  resetDbForTests();
  globalThis.fetch = originalFetch;
  config.tmdb.apiKey = realKey;
});

const app = new Hono();
app.use('/api/*', profileScope);
for (const [path, empty] of KIDS_HIDDEN) app.use(path, kidsEmpty(empty));
app.route('/api/archive', archiveRoutes);
app.route('/api/recommendations', recommendationRoutes);
app.get('/api/stremio/boards', (c) => c.json({ boards: ['de verdade'] }));
const as = (profile: string | null, path: string) => app.request(path, { headers: profile ? { 'X-NW-Profile': profile } : {} });

describe('vitrines fora do perfil infantil', () => {
  test('domínio público e catálogos de addons voltam vazios, sem rede, só para o perfil infantil', async () => {
    const leo = createProfile(db, { name: 'Leo', kids: true });
    let calls = 0;
    globalThis.fetch = (async () => {
      calls++;
      return new Response(JSON.stringify({ response: { docs: [{ identifier: 'noite', title: 'Noite dos Mortos', year: 1968 }] } }));
    }) as unknown as typeof fetch;

    expect(await (await as(leo.id, '/api/archive/search?q=')).json()).toEqual({ results: [], kids: true });
    expect(await (await as(leo.id, '/api/stremio/boards')).json()).toEqual({ boards: [], kids: true });
    expect(calls).toBe(0);

    const adult = (await (await as(null, '/api/archive/search?q=')).json()) as { results: unknown[] };
    expect(adult.results).toHaveLength(1);
    expect(await (await as(null, '/api/stremio/boards')).json()).toEqual({ boards: ['de verdade'] });
  });

  test('"Para você" do perfil infantil só traz família e infantil', async () => {
    config.tmdb.apiKey = 'teste';
    const leo = createProfile(db, { name: 'Leo', kids: true });
    const seed = upsertTitle(db, { source: 'tmdb', sourceId: '862', mediaType: 'movie', title: 'Toy Story' });
    for (const p of [leo.id, 'default']) withProfile(p, () => upsertLibraryEntry(db, seed.id, { watchStatus: 'watched', rating: 9 }));
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          results: [
            { id: 1, title: 'Procurando Nemo', poster_path: null, vote_average: 8, genre_ids: [16, 10751] },
            { id: 2, title: 'Corpse Party', poster_path: null, vote_average: 7, genre_ids: [16, 27] },
            { id: 3, title: 'Adulto Animado', poster_path: null, vote_average: 7, genre_ids: [16, 35] },
          ],
        }),
      )) as unknown as typeof fetch;

    const titles = async (p: string | null) =>
      ((await (await as(p, '/api/recommendations')).json()) as { items: Array<{ title: string }> }).items.map((i) => i.title).sort();
    expect(await titles(leo.id)).toEqual(['Procurando Nemo']);
    expect(await titles(null)).toEqual(['Adulto Animado', 'Corpse Party', 'Procurando Nemo']);
  });
});
