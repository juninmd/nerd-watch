import { Hono } from 'hono';
import { getDb } from '../db/database.ts';
import { tmdbEnabled, tmdbImageUrl, tmdbRecommendations } from '../providers/tmdb.ts';
import { libraryItemResponse, posterUrl } from './library.ts';
import { listLibrary } from '../repo/library.ts';
import { loadSessionCandidates } from '../repo/session.ts';
import { rankBacklog } from '../recommendations/taste.ts';
import { libraryTmdbKeys, pickSeeds, rankForYou } from '../recommendations/for-you.ts';
import { isKidsProfile, kidsSafeTmdb } from '../profiles/kids.ts';

/** "Para você": recomendações da TMDB a partir do que a pessoa avaliou bem. Sem chave TMDB, lista vazia. */
export const recommendationRoutes = new Hono();

/** "Da sua fila": o que está em "quero ver" e combina com o gosto da biblioteca. Não usa rede nem chave TMDB. */
recommendationRoutes.get('/taste', async (c) => {
  const db = await getDb();
  return c.json({ items: rankBacklog(listLibrary(db)).map(({ item, because }) => ({ ...libraryItemResponse(item), because })) });
});

/** "Sessão agora": filmes em "quero ver" e próximo episódio das séries em andamento, com duração e gêneros. */
recommendationRoutes.get('/session', async (c) => {
  const items = loadSessionCandidates(await getDb()).map((r) => ({
    kind: r.episode ? 'episode' : 'movie',
    titleId: r.titleId,
    source: r.source,
    sourceId: r.sourceId,
    mediaType: r.mediaType,
    title: r.title,
    posterUrl: posterUrl(r.source, r.posterPath),
    releaseDate: r.releaseDate,
    voteAverage: r.voteAverage,
    overview: r.overview,
    genres: r.genres ?? [],
    runtimeMinutes: r.runtimeMinutes,
    episode: r.episode,
  }));
  return c.json({ items });
});

recommendationRoutes.get('/', async (c) => {
  if (!tmdbEnabled()) return c.json({ items: [] });
  const db = await getDb();
  const seeds = pickSeeds(db);
  const kids = isKidsProfile(db);
  // Uma semente que falhar (rede, 404) não derruba as outras. No perfil infantil só sobra família e infantil.
  const lists = await Promise.all(
    seeds.map(async (seed) => {
      const results = await tmdbRecommendations(seed.mediaType, seed.tmdbId).catch(() => []);
      return { seed, results: kids ? results.filter((r) => kidsSafeTmdb(r.genre_ids)) : results };
    }),
  );
  const items = rankForYou(lists, libraryTmdbKeys(db)).map(({ posterPath, ...rest }) => ({ ...rest, posterUrl: tmdbImageUrl(posterPath, 'w342') }));
  return c.json({ items });
});
