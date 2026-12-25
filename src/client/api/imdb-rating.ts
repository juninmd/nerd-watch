import { json } from './http.ts';

export interface ImdbRatingQuery {
  imdbId?: string;
  tmdbId?: number;
  mediaType: 'movie' | 'tv';
}

/** Nota do IMDb (Cinemeta, resolvida no servidor); `null` quando o título não tem nota. */
export const getImdbRating = (q: ImdbRatingQuery): Promise<number | null> => {
  const p = new URLSearchParams({ mediaType: q.mediaType });
  if (q.imdbId) p.set('imdbId', q.imdbId);
  if (q.tmdbId !== undefined) p.set('tmdbId', String(q.tmdbId));
  return fetch(`/api/imdb-rating?${p}`)
    .then((r) => json<{ rating: number | null }>(r))
    .then((d) => d.rating);
};
