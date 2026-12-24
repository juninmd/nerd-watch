import type { Database } from 'bun:sqlite';
import { currentProfile } from '../profiles/context.ts';
import { decodeGenres } from '../stats/catalog-fields.ts';
import type { MediaType, TitleSource } from '../types.ts';
import { listUpNext } from './up-next.ts';

/** Teto de candidatos por consulta: a tela mostra os melhores encaixes, não a lista inteira. */
const WANT_MOVIES_LIMIT = 500;
const UP_NEXT_LIMIT = 50;

export interface SessionCandidateRow {
  titleId: string;
  source: TitleSource;
  sourceId: string;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  releaseDate: string | null;
  voteAverage: number | null;
  overview: string | null;
  genres: string[] | null;
  runtimeMinutes: number | null;
  episode: { seasonNumber: number; episodeNumber: number; name: string } | null;
}

interface WantMovieRow {
  title_id: string;
  source: TitleSource;
  source_id: string;
  media_type: MediaType;
  title: string;
  poster_path: string | null;
  release_date: string | null;
  vote_average: number | null;
  overview: string | null;
  genres: string | null;
  runtime_minutes: number | null;
}

interface WatchingMetaRow {
  id: string;
  genres: string | null;
  runtime_minutes: number | null;
  release_date: string | null;
  vote_average: number | null;
  overview: string | null;
}

/**
 * Candidatos para "Sessão agora": filmes em "quero ver" (duração do filme) e o próximo episódio de cada série
 * em andamento (duração do episódio). Uma consulta por bloco, sem N+1; o teto mantém a resposta previsível.
 */
export const loadSessionCandidates = (db: Database): SessionCandidateRow[] => {
  const movies = db
    .query<WantMovieRow, [string, number]>(
      `SELECT t.id AS title_id, t.source, t.source_id, t.media_type, t.title, t.poster_path,
              t.release_date, t.vote_average, t.overview, t.genres, t.runtime_minutes
       FROM library_entries le
       JOIN titles t ON t.id = le.title_id
       WHERE le.profile_id = ? AND le.watch_status = 'want' AND t.media_type = 'movie'
       ORDER BY le.added_at DESC, t.title COLLATE NOCASE ASC
       LIMIT ?`,
    )
    .all(currentProfile(), WANT_MOVIES_LIMIT)
    .map(
      (r): SessionCandidateRow => ({
        titleId: r.title_id,
        source: r.source,
        sourceId: r.source_id,
        mediaType: r.media_type,
        title: r.title,
        posterPath: r.poster_path,
        releaseDate: r.release_date,
        voteAverage: r.vote_average,
        overview: r.overview,
        genres: decodeGenres(r.genres),
        runtimeMinutes: r.runtime_minutes,
        episode: null,
      }),
    );

  const upNext = listUpNext(db, UP_NEXT_LIMIT);
  if (upNext.length === 0) return movies;

  const ids = [...new Set(upNext.map((r) => r.titleId))];
  const meta = new Map(
    db
      .query<WatchingMetaRow, string[]>(
        `SELECT id, genres, runtime_minutes, release_date, vote_average, overview FROM titles
         WHERE id IN (${ids.map(() => '?').join(', ')})`,
      )
      .all(...ids)
      .map((r) => [r.id, r]),
  );

  const episodes = upNext.map((r): SessionCandidateRow => {
    const m = meta.get(r.titleId);
    return {
      titleId: r.titleId,
      source: r.source,
      sourceId: r.sourceId,
      mediaType: r.mediaType,
      title: r.title,
      posterPath: r.posterPath,
      releaseDate: m?.release_date ?? null,
      voteAverage: m?.vote_average ?? null,
      overview: m?.overview ?? null,
      genres: decodeGenres(m?.genres),
      // Sem duração gravada no episódio, usa a típica do título; nenhuma das duas = desconhecida.
      runtimeMinutes: r.runtime ?? m?.runtime_minutes ?? null,
      episode: { seasonNumber: r.seasonNumber, episodeNumber: r.episodeNumber, name: r.episodeName },
    };
  });

  return [...movies, ...episodes];
};
