import type { MiddlewareHandler } from 'hono';
import { getDb } from '../db/database.ts';
import { isKidsProfile } from './kids.ts';

/**
 * Vitrines que o perfil infantil não vê: as fontes não marcam gênero confiável (Internet Archive, AniList, Commons,
 * PeerTube) ou o conteúdo vem de addon de terceiro. Para esse perfil a rota responde vazia, sem tocar a rede, e com
 * `kids: true` para a tela explicar por quê. NASA fica liberada: é acervo científico público.
 */
export const KIDS_HIDDEN: ReadonlyArray<readonly [path: string, empty: Record<string, unknown>]> = [
  ['/api/archive/search', { results: [] }],
  ['/api/anilist/search', { results: [] }],
  ['/api/commons/search', { results: [] }],
  ['/api/commons/public-domain', { results: [] }],
  ['/api/peertube-open/search', { results: [] }],
  ['/api/stremio/boards', { boards: [] }],
  ['/api/stremio/addons/:id/catalog/:type/:catalogId', { items: [] }],
];

export const kidsEmpty =
  (empty: Record<string, unknown>): MiddlewareHandler =>
  async (c, next) => {
    if (c.req.method === 'GET' && isKidsProfile(await getDb())) return c.json({ ...empty, kids: true });
    return next();
  };
