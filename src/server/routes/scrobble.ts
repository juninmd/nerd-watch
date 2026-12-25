import { Hono } from 'hono';
import { getDb } from '../db/database.ts';
import { guardInput, readJsonObject } from '../http/json-body.ts';
import { applyScrobble } from '../scrobble/apply.ts';
import { parseJellyfinEvent } from '../scrobble/jellyfin.ts';
import { parsePlexEvent, readPlexPayload } from '../scrobble/plex.ts';

/**
 * Webhook de "assisti" do Jellyfin. Fica sob `/api`, então vale a mesma regra de acesso do resto: localhost, ou o
 * `ACCESS_TOKEN` em `Authorization: Bearer` (o plugin manda cabeçalho próprio). Evento que não é fim de reprodução
 * responde 200 com `ignored` para o plugin não reenviar.
 */
export const scrobbleRoutes = new Hono();

scrobbleRoutes.post('/jellyfin', (c) =>
  guardInput(c, async () => {
    const event = parseJellyfinEvent(await readJsonObject(c));
    if (!event) return c.json({ status: 'ignored', reason: 'not_completed' });
    return c.json(applyScrobble(await getDb(), event));
  }),
);

/** Webhook do Plex (Plex Pass): `media.scrobble` marca; qualquer outro evento ou corpo ilegível responde 200 `ignored`. */
scrobbleRoutes.post('/plex', (c) =>
  guardInput(c, async () => {
    const payload = await readPlexPayload(c.req.raw).catch(() => null);
    const event = payload ? parsePlexEvent(payload) : null;
    if (!event) return c.json({ status: 'ignored', reason: 'not_completed' });
    return c.json(applyScrobble(await getDb(), event));
  }),
);
