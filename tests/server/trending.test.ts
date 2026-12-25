import type { Database } from 'bun:sqlite';
import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { Hono } from 'hono';
import { config } from '../../src/server/config/config.ts';
import { openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { parsePopular, setCinemetaPopularFetchForTests } from '../../src/server/providers/cinemeta-popular.ts';
import { resetTvmazeRateLimitForTests } from '../../src/server/providers/tvmaze.ts';
import { upsertLibraryEntry } from '../../src/server/repo/library.ts';
import { createProfile } from '../../src/server/repo/profiles.ts';
import { upsertTitle } from '../../src/server/repo/titles.ts';
import { profileScope } from '../../src/server/routes/profiles.ts';
import { trendingRoutes } from '../../src/server/routes/trending.ts';

const realFetch = globalThis.fetch;
const realKey = config.tmdb.apiKey;
const setKey = (key: string | undefined) => {
  (config.tmdb as { apiKey: string | undefined }).apiKey = key;
};
let db: Database;
beforeEach(() => {
  db = openDb(':memory:');
  resetDbForTests(db);
  resetTvmazeRateLimitForTests();
});
afterEach(() => {
  resetDbForTests();
  setCinemetaPopularFetchForTests();
  globalThis.fetch = realFetch;
  setKey(realKey);
});

const app = new Hono();
app.use('/api/*', profileScope);
app.route('/api/trending', trendingRoutes);
interface Item {
  title: string;
  ref: { source: string; id: string } | null;
  inLibrary: boolean;
  backdropUrl: string | null;
}
const load = async (profile?: string) =>
  (await (await app.request('/api/trending', { headers: profile ? { 'X-NW-Profile': profile } : {} })).json()) as { period: string; movies: Item[]; shows: Item[] };

const IMG = 'https://images.metahub.space/poster/small/tt0000001/img';
const meta = (n: number, extra = {}) => ({ imdb_id: `tt000000${n}`, name: `Título ${n}`, releaseInfo: '2025–', released: '2025-03-02T00:00:00.000Z', poster: IMG, background: IMG, imdbRating: '8.1', ...extra });

// As respostas ficam em cache no módulo: a ordem importa, e a falha (que não entra no cache) vem primeiro.
describe('em alta', () => {
  test('fonte fora do ar devolve vitrine vazia, sem guardar a falha', async () => {
    setKey(undefined);
    setCinemetaPopularFetchForTests(async () => new Response('erro', { status: 503 }));
    const res = await app.request('/api/trending');
    expect(res.status).toBe(200);
    expect(res.headers.get('Cache-Control')).toBe('no-store');
    expect(await res.json()).toEqual({ period: 'popular', movies: [], shows: [] });
  });

  test('sem chave: populares do Cinemeta; série ganha ficha da TVmaze, filme fica sem ficha, e a falha de um não tira o outro', async () => {
    setKey(undefined);
    setCinemetaPopularFetchForTests(async () => Response.json({ metas: Array.from({ length: 9 }, (_, i) => meta(i + 1)) }));
    globalThis.fetch = (async (url: string | URL) =>
      String(url).includes('tt0000002') ? new Response('', { status: 404 }) : Response.json({ id: 77 })) as unknown as typeof fetch;
    const t = upsertTitle(db, { source: 'tvmaze', sourceId: '77', mediaType: 'tv', title: 'Título 1', overview: null, posterPath: null, backdropPath: null, releaseDate: null, voteAverage: null });
    upsertLibraryEntry(db, t.id, { watchStatus: 'want' });

    const data = await load();
    expect(data.period).toBe('popular');
    expect(data.movies.every((m) => m.ref === null && !m.inLibrary)).toBe(true);
    expect(data.shows[0]).toMatchObject({ title: 'Título 1', ref: { source: 'tvmaze', id: '77' }, inLibrary: true });
    expect(data.shows[1]).toMatchObject({ title: 'Título 2', ref: null, inLibrary: false });
  });

  test('sem chave, o perfil infantil não recebe nada: o Cinemeta não separa conteúdo de família', async () => {
    setKey(undefined);
    const leo = createProfile(db, { name: 'Leo', kids: true });
    expect(await load(leo.id)).toEqual({ period: 'popular', movies: [], shows: [] });
  });

  test('com chave: ranking da semana, dez por tipo, e o perfil infantil só vê família', async () => {
    setKey('chave-de-teste');
    globalThis.fetch = (async (url: string | URL) => {
      const tv = String(url).includes('/trending/tv/week');
      return Response.json({
        results: Array.from({ length: 12 }, (_, i) => ({ id: i + 1, [tv ? 'name' : 'title']: `T${i + 1}`, poster_path: '/p.jpg', backdrop_path: '/b.jpg', vote_average: 7, genre_ids: i === 3 ? [10751] : [27] })),
      });
    }) as unknown as typeof fetch;
    const data = await load();
    expect(data.period).toBe('week');
    expect([data.movies.length, data.shows.length]).toEqual([10, 10]);
    // O destaque ocupa a tela inteira: abaixo de 1280 px a arte aparece borrada.
    expect(data.movies[0]?.backdropUrl).toContain('/w1280/');

    const leo = createProfile(db, { name: 'Leo', kids: true });
    const kids = await load(leo.id);
    expect([...kids.movies, ...kids.shows].map((m) => m.title)).toEqual(['T4', 'T4']);
  });
});

describe('populares do Cinemeta', () => {
  test('imagem de outro servidor e item sem id do IMDb não passam', () => {
    const [ok, ...rest] = parsePopular({ metas: [meta(1, { poster: 'https://rastreador.example/a.png', imdbRating: '' }), meta(2, { imdb_id: '../x' }), null, { name: 'sem id' }] });
    expect(rest).toEqual([]);
    expect(ok).toMatchObject({ posterUrl: null, backdropUrl: IMG, rating: null, year: '2025', releaseDate: '2025-03-02' });
    expect(parsePopular(null)).toEqual([]);
  });
});
