import { Hono } from 'hono';
import { getDb } from '../db/database.ts';
import { isKidsProfile } from '../profiles/kids.ts';
import { loadTrending, type Trending, type TrendingTitle } from '../recommendations/trending.ts';
import { libraryCatalogKeys } from '../repo/library.ts';

export const trendingRoutes = new Hono();

/** "Em alta" do Início. É vitrine: fonte fora do ar vira lista vazia e a tela segue sem ela. */
trendingRoutes.get('/', async (c) => {
  const db = await getDb();
  let data: Trending;
  try {
    data = await loadTrending(isKidsProfile(db));
  } catch (err) {
    console.warn('[nerd-watch] em alta indisponível', err instanceof Error ? err.message : err);
    c.header('Cache-Control', 'no-store');
    return c.json({ period: 'popular', movies: [], shows: [] });
  }
  const keys = libraryCatalogKeys(db);
  const mark = (t: TrendingTitle) => ({ ...t, inLibrary: t.ref !== null && keys.has(`${t.ref.source}:${t.mediaType}:${t.ref.id}`) });
  return c.json({ period: data.period, movies: data.movies.map(mark), shows: data.shows.map(mark) });
});
