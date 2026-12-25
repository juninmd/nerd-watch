import type { Database } from 'bun:sqlite';
import { currentProfile } from '../profiles/context.ts';
import type { TmdbRecommendation } from '../providers/tmdb.ts';
import type { MediaType } from '../types.ts';

export const SEED_LIMIT = 6;
export const RESULT_LIMIT = 20;
/** Nota mínima (0 a 10) para um título virar semente; sem nota, "assisti" conta como 7. */
const MIN_SEED_RATING = 7;
const UNRATED_WEIGHT = 7;

export interface Seed {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  weight: number;
}

export interface ForYouItem {
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath: string | null;
  voteAverage: number;
  year: string | null;
  because: string;
}

/** Sementes: o que a pessoa avaliou bem (ou terminou sem nota), dos mais bem avaliados e recentes primeiro. */
export const pickSeeds = (db: Database, limit = SEED_LIMIT): Seed[] =>
  db
    .query<{ source_id: string; media_type: MediaType; title: string; rating: number | null }, [number, number, string]>(
      `SELECT t.source_id, t.media_type, t.title, le.rating FROM library_entries le JOIN titles t ON t.id = le.title_id
       WHERE le.profile_id = ?3 AND t.source = 'tmdb' AND le.watch_status = 'watched' AND (le.rating IS NULL OR le.rating >= ?1)
       ORDER BY COALESCE(le.rating, ${UNRATED_WEIGHT}) DESC, le.updated_at DESC LIMIT ?2`,
    )
    .all(MIN_SEED_RATING, limit, currentProfile())
    .filter((r) => /^\d+$/.test(r.source_id))
    .map((r) => ({ tmdbId: Number(r.source_id), mediaType: r.media_type, title: r.title, weight: r.rating ?? UNRATED_WEIGHT }));

/** Ids TMDB que já estão na biblioteca (qualquer status): recomendar o que a pessoa já tem não ajuda. */
export const libraryTmdbKeys = (db: Database): Set<string> =>
  new Set(
    db
      .query<{ k: string }, [string]>(
        `SELECT t.media_type || ':' || t.source_id AS k FROM library_entries le JOIN titles t ON t.id = le.title_id WHERE le.profile_id = ? AND t.source = 'tmdb'`,
      )
      .all(currentProfile())
      .map((r) => r.k),
  );

/**
 * Junta as listas: cada aparição soma o peso da semente dividido pela posição na lista dela. Título que vem
 * de várias sementes sobe; o "porque" cita a semente que mais contribuiu.
 */
export const rankForYou = (lists: Array<{ seed: Seed; results: TmdbRecommendation[] }>, exclude: Set<string>, limit = RESULT_LIMIT): ForYouItem[] => {
  const acc = new Map<string, { item: ForYouItem; score: number; best: number }>();
  for (const { seed, results } of lists) {
    results.forEach((r, i) => {
      const key = `${seed.mediaType}:${r.id}`;
      if (exclude.has(key)) return;
      const gain = seed.weight / (i + 1);
      const cur = acc.get(key);
      if (cur) {
        cur.score += gain;
        if (gain > cur.best) Object.assign(cur, { best: gain, item: { ...cur.item, because: seed.title } });
        return;
      }
      const date = r.release_date || r.first_air_date || '';
      acc.set(key, {
        score: gain,
        best: gain,
        item: {
          tmdbId: r.id,
          mediaType: seed.mediaType,
          title: r.title ?? r.name ?? '',
          posterPath: r.poster_path,
          voteAverage: r.vote_average,
          year: /^\d{4}/.test(date) ? date.slice(0, 4) : null,
          because: seed.title,
        },
      });
    });
  }
  return [...acc.values()]
    .filter((v) => v.item.title)
    .sort((a, b) => b.score - a.score || b.item.voteAverage - a.item.voteAverage)
    .slice(0, limit)
    .map((v) => v.item);
};
