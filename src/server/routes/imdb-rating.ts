import { Hono } from 'hono';
import { guardInput } from '../http/json-body.ts';
import { ValidationError } from '../lib/validation-error.ts';
import { cinemetaImdbRating } from '../providers/cinemeta.ts';
import { tmdbExternalIds } from '../providers/tmdb.ts';

export const imdbRatingRoutes = new Hono();

const IMDB = /^tt\d{5,10}$/;
const TMDB_ID = /^[1-9]\d{0,9}$/;

/** Nota do IMDb de um título (`imdbId`, ou `tmdbId` resolvido pelo servidor). Sem nota conhecida, `rating: null`. */
imdbRatingRoutes.get('/', (c) =>
  guardInput(c, async () => {
    const rawImdb = c.req.query('imdbId');
    const rawTmdb = c.req.query('tmdbId');
    if (rawImdb !== undefined && !IMDB.test(rawImdb)) throw new ValidationError('imdbId inválido');
    if (rawTmdb !== undefined && !TMDB_ID.test(rawTmdb)) throw new ValidationError('tmdbId inválido');
    if (!rawImdb && !rawTmdb) throw new ValidationError('informe imdbId ou tmdbId');
    const mediaType = c.req.query('mediaType') === 'movie' ? 'movie' : 'tv';
    const imdbId = rawImdb ?? (await tmdbExternalIds(mediaType, Number(rawTmdb)).catch(() => null));
    if (!imdbId) return c.json({ rating: null });
    try {
      c.header('Cache-Control', 'private, max-age=3600');
      return c.json({ rating: await cinemetaImdbRating(imdbId, mediaType) });
    } catch {
      return c.json({ error: 'nota do IMDb indisponível agora' }, 502);
    }
  }),
);
