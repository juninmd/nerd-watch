import { Hono } from 'hono';
import { getDb } from '../db/database.ts';
import { hasControlChar } from '../lib/text-guards.ts';
import { ALL_PUBLIC_DOMAIN, archiveMovieDetails, archiveSearchPublicDomain, isPublicDomainCollection, PUBLIC_DOMAIN_COLLECTIONS } from '../providers/archive.ts';
import { getLibraryEntryByTitle } from '../repo/library.ts';
import { upsertTitle } from '../repo/titles.ts';
import { archiveTorrentUrl } from '../torrent/engine.ts';

const MAX_QUERY_LEN = 200;

export const archiveRoutes = new Hono();

archiveRoutes.get('/collections', (c) => c.json({ collections: Object.entries(PUBLIC_DOMAIN_COLLECTIONS).map(([id, label]) => ({ id, label })) }));

archiveRoutes.get('/search', async (c) => {
  const query = c.req.query('q')?.trim() ?? '';
  if (query.length > MAX_QUERY_LEN || hasControlChar(query)) return c.json({ error: 'consulta inválida' }, 400);
  const collection = c.req.query('collection') ?? ALL_PUBLIC_DOMAIN;
  if (!isPublicDomainCollection(collection)) return c.json({ error: 'coleção não suportada' }, 400);
  try {
    const results = await archiveSearchPublicDomain(query, 24, collection);
    return c.json({ results });
  } catch {
    return c.json({ error: 'Internet Archive indisponível no momento' }, 502);
  }
});

archiveRoutes.get('/:identifier', async (c) => {
  const identifier = c.req.param('identifier');
  if (!archiveTorrentUrl(identifier)) return c.json({ error: 'identificador inválido' }, 400);
  try {
    const movie = await archiveMovieDetails(identifier);
    if (!movie) return c.json({ error: 'item não encontrado' }, 404);

    const db = await getDb();
    const titleRow = upsertTitle(db, {
      source: 'archive',
      sourceId: movie.identifier,
      mediaType: 'movie',
      title: movie.title,
      overview: movie.overview,
      posterPath: movie.thumbnailUrl,
      releaseDate: movie.year ? `${movie.year}-01-01` : null,
    });
    const libraryEntry = getLibraryEntryByTitle(db, titleRow.id);

    return c.json({
      titleId: titleRow.id,
      identifier: movie.identifier,
      title: movie.title,
      overview: movie.overview,
      year: movie.year,
      posterUrl: movie.thumbnailUrl,
      embedUrl: movie.embedUrl,
      torrentUrl: movie.torrentUrl,
      detailsUrl: movie.detailsUrl,
      subtitleUrl: movie.subtitleUrl,
      hasPlayableVideo: movie.hasPlayableVideo,
      directVideoUrl: movie.directVideoUrl ?? null,
      library: libraryEntry,
    });
  } catch {
    return c.json({ error: 'Internet Archive indisponível no momento' }, 502);
  }
});
