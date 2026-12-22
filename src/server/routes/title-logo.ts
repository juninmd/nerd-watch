import { Hono } from 'hono';
import { guardInput } from '../http/json-body.ts';
import { ValidationError } from '../lib/validation-error.ts';
import { cinemetaLogo } from '../providers/cinemeta.ts';
import { tmdbExternalIds } from '../providers/tmdb.ts';
import { tvmazeShowInfo } from '../providers/tvmaze.ts';

export const titleLogoRoutes = new Hono();

const IMDB = /^tt\d{5,10}$/;
const NUMERIC = /^[1-9]\d{0,9}$/;

/** O Cinemeta só conhece a id do IMDb: as outras fontes são traduzidas aqui, para o cliente não fazer duas viagens. */
const imdbIdOf = async (source: string, id: string, mediaType: 'movie' | 'tv'): Promise<string | null> => {
  if (source === 'imdb') return id;
  if (source === 'tmdb') return tmdbExternalIds(mediaType, Number(id));
  return (await tvmazeShowInfo(Number(id))).imdbId;
};

/** Logo (PNG transparente) de um título. O logo é enfeite: qualquer falha vira `logoUrl: null` e a tela fica com o nome. */
titleLogoRoutes.get('/', (c) =>
  guardInput(c, async () => {
    const source = c.req.query('source') ?? '';
    const id = c.req.query('id') ?? '';
    if (!['imdb', 'tmdb', 'tvmaze'].includes(source)) throw new ValidationError('source deve ser imdb, tmdb ou tvmaze');
    if (!(source === 'imdb' ? IMDB : NUMERIC).test(id)) throw new ValidationError('id inválido');
    const mediaType = c.req.query('mediaType') === 'movie' ? 'movie' : 'tv';
    try {
      const imdbId = await imdbIdOf(source, id, mediaType);
      const logoUrl = imdbId ? await cinemetaLogo(imdbId, mediaType) : null;
      c.header('Cache-Control', 'private, max-age=86400');
      return c.json({ logoUrl });
    } catch {
      // Sem cache: a próxima visita tenta de novo.
      c.header('Cache-Control', 'no-store');
      return c.json({ logoUrl: null });
    }
  }),
);
