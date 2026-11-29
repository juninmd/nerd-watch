import { Hono } from 'hono';
import { getDb } from '../db/database.ts';
import { tmdbEnabled, tmdbImageUrl, tmdbRecommendations } from '../providers/tmdb.ts';
import { libraryTmdbKeys, pickSeeds, rankForYou } from '../recommendations/for-you.ts';

/** "Para você": recomendações da TMDB a partir do que a pessoa avaliou bem. Sem chave TMDB, lista vazia. */
export const recommendationRoutes = new Hono();

recommendationRoutes.get('/', async (c) => {
  if (!tmdbEnabled()) return c.json({ items: [] });
  const db = await getDb();
  const seeds = pickSeeds(db);
  // Uma semente que falhar (rede, 404) não derruba as outras.
  const lists = await Promise.all(seeds.map(async (seed) => ({ seed, results: await tmdbRecommendations(seed.mediaType, seed.tmdbId).catch(() => []) })));
  const items = rankForYou(lists, libraryTmdbKeys(db)).map(({ posterPath, ...rest }) => ({ ...rest, posterUrl: tmdbImageUrl(posterPath, 'w342') }));
  return c.json({ items });
});
