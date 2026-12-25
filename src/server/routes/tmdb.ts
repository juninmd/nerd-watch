import { Hono, type Context } from 'hono';
import type { Database } from 'bun:sqlite';
import { getDb } from '../db/database.ts';
import { getLibraryEntryByTitle } from '../repo/library.ts';
import { findTitleBySource, getSeasonsWithEpisodes, replaceEpisodes, setCatalogStats, upsertSeason, upsertTitle } from '../repo/titles.ts';
import {
  TmdbNotConfiguredError,
  TmdbRequestError,
  tmdbImageUrl,
  tmdbSeasonEpisodes,
  tmdbTitleDetails,
  tmdbTrailerKey,
  tmdbWatchProviders,
} from '../providers/tmdb.ts';
import { compareSources, pickTvmazeMatch } from '../compare/source-compare.ts';
import { tvmazeSearchShows } from '../providers/tvmaze.ts';
import { CatalogRequestError } from '../lib/catalog-text.ts';
import type { MediaType } from '../types.ts';

export const tmdbRoutes = new Hono();

const isMediaType = (v: string): v is MediaType => v === 'movie' || v === 'tv';
const POSITIVE_ID_RE = /^[1-9]\d{0,9}$/;
const SEASON_NUM_RE = /^\d{1,4}$/;

const handleProviderError = (c: Context, err: unknown) => {
  if (err instanceof TmdbNotConfiguredError) return c.json({ error: err.message }, 501);
  if (err instanceof TmdbRequestError) return c.json({ error: err.message }, err.status === 404 ? 404 : 502);
  throw err;
};

/**
 * Provedor fora do ar (sem chave, 5xx ou limite): os dados que já vieram da TMDB em outra sessão ainda
 * servem. 404 não entra — o título pode ter sido removido, e repetir dado velho seria mentir.
 */
const canUseCache = (err: unknown): boolean =>
  err instanceof TmdbNotConfiguredError || (err instanceof TmdbRequestError && err.status !== 404);

/** Ficha salva no banco, no mesmo formato da resposta da TMDB (trailer e provedores ficam vazios). */
const cachedDetail = (db: Database, mediaType: MediaType, sourceId: string) => {
  const row = findTitleBySource(db, 'tmdb', sourceId);
  if (!row || row.media_type !== mediaType) return null;
  const seasons = mediaType === 'tv' ? getSeasonsWithEpisodes(db, row.id) : [];
  return {
    titleId: row.id,
    title: row.title,
    overview: row.overview ?? '',
    posterUrl: tmdbImageUrl(row.poster_path, 'w500'),
    backdropUrl: tmdbImageUrl(row.backdrop_path, 'w780'),
    releaseDate: row.release_date,
    voteAverage: row.vote_average ?? 0,
    status: row.metadata_status ?? 'Dados salvos',
    trailerKey: null,
    seasons: seasons.map((s) => ({
      seasonNumber: s.season_number,
      name: s.name,
      overview: s.overview ?? '',
      airDate: s.air_date,
      posterUrl: tmdbImageUrl(s.poster_path, 'w342'),
      episodeCount: s.episodes.length,
    })),
    watchProviders: { link: null, flatrate: [], rent: [], buy: [] },
    library: getLibraryEntryByTitle(db, row.id),
    cached: true,
  };
};

/** Episódios de uma temporada já baixados, no formato da TMDB. */
const cachedSeason = (db: Database, sourceId: string, seasonNumber: number) => {
  const row = findTitleBySource(db, 'tmdb', sourceId);
  if (row?.media_type !== 'tv') return null;
  const season = getSeasonsWithEpisodes(db, row.id).find((s) => s.season_number === seasonNumber);
  if (!season) return null;
  return {
    titleId: row.id,
    seasonNumber,
    episodes: season.episodes.map((e) => ({
      episodeNumber: e.episode_number,
      name: e.name,
      overview: e.overview ?? '',
      airDate: e.air_date,
      runtime: e.runtime,
      stillUrl: tmdbImageUrl(e.still_path, 'w342'),
    })),
    cached: true,
  };
};

/** Compara a série com a TVmaze (status, estreia, nota). Sem correspondência segura, devolve `match: null` em vez de chutar. */
tmdbRoutes.get('/tv/:id/compare', async (c) => {
  const rawId = c.req.param('id');
  if (!POSITIVE_ID_RE.test(rawId)) return c.json({ error: 'parâmetros inválidos' }, 400);
  const id = Number(rawId);
  try {
    const d = await tmdbTitleDetails('tv', id);
    const year = d.release_date?.slice(0, 4) ?? null;
    const hits = await tvmazeSearchShows(d.title).catch((err) => {
      if (err instanceof CatalogRequestError) return [];
      throw err;
    });
    const match = pickTvmazeMatch(d.title, year, hits);
    if (!match) return c.json({ match: null, rows: [] });
    const rows = compareSources({ status: d.status, year, rating: d.vote_average || null }, { status: match.status, year: match.year, rating: match.rating });
    return c.json({ match: { id: String(match.id), name: match.name }, rows });
  } catch (err) {
    return handleProviderError(c, err);
  }
});

tmdbRoutes.get('/:mediaType/:id', async (c) => {
  const mediaType = c.req.param('mediaType');
  const rawId = c.req.param('id');
  if (!isMediaType(mediaType)) return c.json({ error: 'parâmetros inválidos' }, 400);
  const db = await getDb();
  // Ids de demonstração/manuais não são numéricos: se a ficha já está salva, ela abre mesmo assim.
  if (!POSITIVE_ID_RE.test(rawId)) {
    const cached = cachedDetail(db, mediaType, rawId);
    if (cached) return c.json(cached);
    return c.json({ error: 'parâmetros inválidos' }, 400);
  }
  const id = Number(rawId);

  try {
    const [details, providers, trailerKey] = await Promise.all([
      tmdbTitleDetails(mediaType, id),
      tmdbWatchProviders(mediaType, id),
      tmdbTrailerKey(mediaType, id).catch(() => null),
    ]);
    const titleRow = db.transaction(() => {
      const row = upsertTitle(db, {
        source: 'tmdb',
        sourceId: String(id),
        mediaType,
        title: details.title,
        overview: details.overview,
        posterPath: details.poster_path,
        backdropPath: details.backdrop_path,
        releaseDate: details.release_date,
        voteAverage: details.vote_average,
      });
      // Gêneros e duração são catálogo: preenchidos a cada detalhe aberto, sem tocar na lista do usuário.
      setCatalogStats(db, row.id, { genres: details.genres, runtimeMinutes: details.runtimeMinutes });
      return row;
    })();
    const libraryEntry = getLibraryEntryByTitle(db, titleRow.id);

    return c.json({
      titleId: titleRow.id,
      title: details.title,
      overview: details.overview,
      posterUrl: tmdbImageUrl(details.poster_path, 'w500'),
      backdropUrl: tmdbImageUrl(details.backdrop_path, 'w780'),
      releaseDate: details.release_date,
      voteAverage: details.vote_average,
      status: details.status,
      trailerKey,
      seasons: (details.seasons ?? []).map((s) => ({
        seasonNumber: s.season_number,
        name: s.name,
        overview: s.overview,
        airDate: s.air_date,
        posterUrl: tmdbImageUrl(s.poster_path, 'w342'),
        episodeCount: s.episode_count,
      })),
      watchProviders: {
        link: providers.link,
        flatrate: providers.flatrate.map((p) => ({ name: p.provider_name, logoUrl: tmdbImageUrl(p.logo_path, 'w342') })),
        rent: providers.rent.map((p) => ({ name: p.provider_name, logoUrl: tmdbImageUrl(p.logo_path, 'w342') })),
        buy: providers.buy.map((p) => ({ name: p.provider_name, logoUrl: tmdbImageUrl(p.logo_path, 'w342') })),
      },
      library: libraryEntry,
    });
  } catch (err) {
    if (canUseCache(err)) {
      const cached = cachedDetail(db, mediaType, rawId);
      if (cached) return c.json(cached);
    }
    return handleProviderError(c, err);
  }
});

tmdbRoutes.get('/:mediaType/:id/season/:num', async (c) => {
  const mediaType = c.req.param('mediaType');
  const rawId = c.req.param('id');
  const rawSeason = c.req.param('num');
  if (mediaType !== 'tv' || !SEASON_NUM_RE.test(rawSeason)) {
    return c.json({ error: 'parâmetros inválidos' }, 400);
  }
  const seasonNumber = Number(rawSeason);
  const db = await getDb();
  // Mesmo caso da ficha: id salvo que não é numérico continua abrindo offline.
  if (!POSITIVE_ID_RE.test(rawId)) {
    const cached = cachedSeason(db, rawId, seasonNumber);
    if (cached) return c.json(cached);
    return c.json({ error: 'parâmetros inválidos' }, 400);
  }
  const id = Number(rawId);

  try {
    const [details, episodes] = await Promise.all([tmdbTitleDetails('tv', id), tmdbSeasonEpisodes(id, seasonNumber)]);
    const seasonMeta = details.seasons?.find((s) => s.season_number === seasonNumber);
    const { titleRow, cached } = db.transaction(() => {
      const row = upsertTitle(db, {
        source: 'tmdb',
        sourceId: String(id),
        mediaType: 'tv',
        title: details.title,
        overview: details.overview,
        posterPath: details.poster_path,
        backdropPath: details.backdrop_path,
        releaseDate: details.release_date,
        voteAverage: details.vote_average,
      });
      const seasonRow = upsertSeason(db, row.id, {
        seasonNumber,
        name: seasonMeta?.name ?? `Temporada ${seasonNumber}`,
        overview: seasonMeta?.overview ?? null,
        airDate: seasonMeta?.air_date ?? null,
        posterPath: seasonMeta?.poster_path ?? null,
      });
      const eps = replaceEpisodes(
        db,
        seasonRow.id,
        episodes.map((e) => ({
          episodeNumber: e.episode_number,
          name: e.name,
          overview: e.overview,
          airDate: e.air_date,
          runtime: e.runtime,
          stillPath: e.still_path,
        })),
      );
      return { titleRow: row, cached: eps };
    })();

    return c.json({
      titleId: titleRow.id,
      seasonNumber,
      episodes: cached.map((e) => ({
        episodeNumber: e.episode_number,
        name: e.name,
        overview: e.overview,
        airDate: e.air_date,
        runtime: e.runtime,
        stillUrl: tmdbImageUrl(e.still_path, 'w342'),
      })),
    });
  } catch (err) {
    if (canUseCache(err)) {
      const cached = cachedSeason(db, rawId, seasonNumber);
      if (cached) return c.json(cached);
    }
    return handleProviderError(c, err);
  }
});
