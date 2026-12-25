import type { Database } from 'bun:sqlite';
import { mapLimit } from '../lib/map-limit.ts';
import { TmdbRequestError, type TmdbEpisode, type TmdbSeasonSummary, type TmdbTitleDetails } from '../providers/tmdb.ts';
import { replaceEpisodes, updateTitleMetadata, upsertSeason } from '../repo/titles.ts';
import type { MediaType, TitleRow } from '../types.ts';

export interface RefreshDeps {
  db: Database;
  fetchDetails: (mediaType: MediaType, id: number) => Promise<TmdbTitleDetails>;
  fetchSeasonEpisodes: (tvId: number, seasonNumber: number) => Promise<TmdbEpisode[]>;
  now?: () => Date;
}

export interface RefreshResult {
  seasons: number;
  episodes: number;
  refreshedAt: string;
}

/**
 * Re-busca a TMDB e atualiza catálogo (título, temporadas, episódios). Busca tudo antes de gravar: se qualquer
 * chamada falhar, nada é escrito. Não toca em `library_entries`: status, nota, anotações e progresso são do usuário.
 */
export const refreshTitle = async (deps: RefreshDeps, title: TitleRow): Promise<RefreshResult> => {
  const tmdbId = Number(title.source_id);
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) throw new TmdbRequestError(404, 'id TMDB inválido');
  const details = await deps.fetchDetails(title.media_type, tmdbId);

  // Uma série de 20 temporadas não pode somar 20 chamadas em série: 3 em voo já reduz o tempo
  // sem virar rajada na TMDB. A ordem é preservada para a gravação.
  const seasons: Array<{ meta: TmdbSeasonSummary; episodes: TmdbEpisode[] }> =
    title.media_type === 'tv'
      ? await mapLimit(details.seasons ?? [], 3, async (meta) => ({ meta, episodes: await deps.fetchSeasonEpisodes(tmdbId, meta.season_number) }))
      : [];

  const refreshedAt = (deps.now ?? (() => new Date()))().toISOString();
  deps.db.transaction(() => {
    updateTitleMetadata(
      deps.db,
      title.id,
      {
        title: details.title,
        overview: details.overview,
        posterPath: details.poster_path,
        backdropPath: details.backdrop_path,
        releaseDate: details.release_date,
        voteAverage: details.vote_average,
        status: details.status,
        genres: details.genres,
        runtimeMinutes: details.runtimeMinutes,
      },
      refreshedAt,
    );
    for (const { meta, episodes } of seasons) {
      const seasonRow = upsertSeason(deps.db, title.id, {
        seasonNumber: meta.season_number,
        name: meta.name,
        overview: meta.overview,
        airDate: meta.air_date,
        posterPath: meta.poster_path,
      });
      replaceEpisodes(
        deps.db,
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
    }
  })();

  const episodeCount = seasons.reduce((total, s) => total + s.episodes.length, 0);
  return { seasons: seasons.length, episodes: episodeCount, refreshedAt };
};
