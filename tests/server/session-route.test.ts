import { beforeEach, describe, expect, test } from 'bun:test';
import type { Database } from 'bun:sqlite';
import { getDb, openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { upsertLibraryEntry } from '../../src/server/repo/library.ts';
import { replaceEpisodes, setCatalogStats, upsertSeason, upsertTitle } from '../../src/server/repo/titles.ts';
import { recommendationRoutes } from '../../src/server/routes/recommendations.ts';

let db: Database;
beforeEach(async () => {
  resetDbForTests(openDb(':memory:'));
  db = await getDb();
});

const addMovie = (id: string, name: string, status: 'want' | 'watching' | 'watched' | 'dropped', stats?: { genres: string[]; runtime: number | null }, score: number | null = null) => {
  const t = upsertTitle(db, { source: 'tmdb', sourceId: id, mediaType: 'movie', title: name, posterPath: `/p-${id}.jpg`, voteAverage: score, overview: `Sinopse de ${name}` });
  if (stats) setCatalogStats(db, t.id, { genres: stats.genres, runtimeMinutes: stats.runtime });
  upsertLibraryEntry(db, t.id, { watchStatus: status });
  return t;
};

const addSeries = (id: string, name: string, options: { status: 'want' | 'watching' | 'watched'; episodeRuntime: number | null; fallbackRuntime?: number | null }) => {
  const t = upsertTitle(db, { source: 'tmdb', sourceId: id, mediaType: 'tv', title: name, posterPath: `/tv-${id}.jpg`, voteAverage: 8.5 });
  setCatalogStats(db, t.id, { genres: ['Drama'], runtimeMinutes: options.fallbackRuntime ?? null });
  const season = upsertSeason(db, t.id, { seasonNumber: 1, name: 'Temporada 1' });
  replaceEpisodes(db, season.id, [
    { episodeNumber: 1, name: 'Primeiro', runtime: 40 },
    { episodeNumber: 2, name: 'Segundo', runtime: options.episodeRuntime },
    { episodeNumber: 3, name: 'Terceiro', runtime: 39 },
  ]);
  upsertLibraryEntry(db, t.id, { watchStatus: options.status, currentSeason: 1, currentEpisode: 1 });
  return t;
};

describe('GET /api/recommendations/session', () => {
  test('traz filmes em "quero ver" com duração e gêneros, e exclui outros status', async () => {
    const wanted = addMovie('1', 'Filme da Fila', 'want', { genres: ['Drama', 'Suspense'], runtime: 107 }, 7.9);
    addMovie('2', 'Assistindo', 'watching', { genres: ['Drama'], runtime: 100 });
    addMovie('3', 'Já Vi', 'watched', { genres: ['Drama'], runtime: 100 });
    addMovie('4', 'Abandonei', 'dropped', { genres: ['Drama'], runtime: 100 });

    const res = await recommendationRoutes.request('/session');
    expect(res.status).toBe(200);
    const { items } = (await res.json()) as { items: Array<Record<string, unknown>> };
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      kind: 'movie',
      titleId: wanted.id,
      source: 'tmdb',
      sourceId: '1',
      mediaType: 'movie',
      title: 'Filme da Fila',
      posterUrl: 'https://image.tmdb.org/t/p/w342/p-1.jpg',
      voteAverage: 7.9,
      overview: 'Sinopse de Filme da Fila',
      genres: ['Drama', 'Suspense'],
      runtimeMinutes: 107,
      episode: null,
    });
  });

  test('filme sem duração ou sem gêneros ainda volta, com null e lista vazia (o cliente decide)', async () => {
    addMovie('1', 'Sem Dados', 'want', { genres: [], runtime: null });
    const { items } = (await (await recommendationRoutes.request('/session')).json()) as {
      items: Array<{ runtimeMinutes: number | null; genres: string[] }>;
    };
    expect(items[0]?.runtimeMinutes).toBeNull();
    expect(items[0]?.genres).toEqual([]);
  });

  test('série em andamento entra com o próximo episódio e usa a duração típica quando o episódio não tem', async () => {
    addSeries('10', 'Série Com Duração', { status: 'watching', episodeRuntime: 48 });
    addSeries('11', 'Série Fallback', { status: 'watching', episodeRuntime: null, fallbackRuntime: 50 });
    addSeries('12', 'Série Sem Nada', { status: 'watching', episodeRuntime: null });
    addSeries('13', 'Série Quero Ver', { status: 'want', episodeRuntime: 45 });

    const { items } = (await (await recommendationRoutes.request('/session')).json()) as {
      items: Array<{ title: string; kind: string; runtimeMinutes: number | null; episode: { seasonNumber: number; episodeNumber: number; name: string } | null }>;
    };
    expect(items.map((i) => i.title).sort()).toEqual(['Série Com Duração', 'Série Fallback', 'Série Sem Nada']);
    const byTitle = Object.fromEntries(items.map((i) => [i.title, i]));
    expect(byTitle['Série Com Duração']).toMatchObject({
      kind: 'episode',
      runtimeMinutes: 48,
      episode: { seasonNumber: 1, episodeNumber: 2, name: 'Segundo' },
    });
    expect(byTitle['Série Fallback']?.runtimeMinutes).toBe(50);
    expect(byTitle['Série Sem Nada']?.runtimeMinutes).toBeNull();
  });

  test('o próximo episódio é o primeiro depois do marcador, não o já visto nem o final da temporada', async () => {
    const t = addSeries('20', 'Série Marcada', { status: 'watching', episodeRuntime: 42 });
    upsertLibraryEntry(db, t.id, { watchStatus: 'watching', currentSeason: 1, currentEpisode: 2 });
    const { items } = (await (await recommendationRoutes.request('/session')).json()) as {
      items: Array<{ episode: { episodeNumber: number } | null }>;
    };
    expect(items[0]?.episode?.episodeNumber).toBe(3);
  });
});
