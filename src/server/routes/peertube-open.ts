import { Hono } from 'hono';
import { ValidationError } from '../lib/validation-error.ts';
import { openPeertubeDetails, searchOpenPeertube } from '../providers/peertube/open.ts';
import { SourceError } from '../providers/sources/types.ts';

export const peertubeOpenRoutes = new Hono();

peertubeOpenRoutes.get('/search', async (c) => {
  try {
    return c.json({ results: await searchOpenPeertube(c.req.query('q')?.trim() ?? '', 24) });
  } catch (err) {
    if (err instanceof ValidationError) return c.json({ error: err.message }, 400);
    return c.json({ error: 'PeerTube indisponível no momento' }, 502);
  }
});

peertubeOpenRoutes.get('/:host/:uuid', async (c) => {
  try {
    const video = await openPeertubeDetails(c.req.param('host'), c.req.param('uuid'));
    return video ? c.json(video) : c.json({ error: 'vídeo não encontrado ou sem licença livre' }, 404);
  } catch (err) {
    if (err instanceof ValidationError) return c.json({ error: err.message }, 400);
    if (err instanceof SourceError && err.status === 404) return c.json({ error: err.message }, 404);
    return c.json({ error: 'PeerTube indisponível no momento' }, 502);
  }
});
