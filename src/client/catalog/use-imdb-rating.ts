import { useEffect, useState } from 'react';
import { getImdbRating } from '../api/imdb-rating.ts';

/** Rótulo "IMDb 8.7" para os metadados; sem nota ou com falha, `null` e a linha segue sem ele. */
export const imdbLabel = (rating: number | null): string | null =>
  rating != null && Number.isFinite(rating) && rating > 0 ? `IMDb ${rating.toFixed(1)}` : null;

/** Busca pela id do IMDb quando conhecida; senão o servidor resolve a partir da id do TMDB. */
export const useImdbRating = (mediaType: 'movie' | 'tv', imdbId?: string, tmdbId?: number): string | null => {
  const [rating, setRating] = useState<number | null>(null);
  useEffect(() => {
    setRating(null);
    if (!imdbId && tmdbId === undefined) return;
    let live = true;
    getImdbRating({ mediaType, imdbId, tmdbId })
      .then((r) => live && setRating(r))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [mediaType, imdbId, tmdbId]);
  return imdbLabel(rating);
};
