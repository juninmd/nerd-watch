import { type Context, Hono } from 'hono';
import { deleteCookie, getCookie, setCookie } from 'hono/cookie';
import { BodyError, readJsonObject } from '../http/json-body.ts';
import { isSecureRequest } from '../http/access.ts';
import { parseMedia, parseName, parseStateInput, parseText, PartyError, type Rooms } from '../party/rooms.ts';

/** Cabeçalho com a chave de quem está na sala (anfitrião e convidados). Vai em `fetch`, então passa pelo IPC do desktop. */
export const PARTY_HEADER = 'x-nw-party';
/** O `<video>` do convidado não manda cabeçalho: o cookie (só de `/api`) liberta o vídeo daquela sala e nada mais. */
export const PARTY_COOKIE = 'nw_party';
export const ROOM_ID_RE = /^[A-Za-z0-9_-]{12}$/;
const KEY_RE = /^[A-Za-z0-9_-]{43}$/;

const memberKey = (c: Context): string | undefined => {
  const key = c.req.header(PARTY_HEADER);
  return key && KEY_RE.test(key) ? key : undefined;
};

/** `<sala>.<chave>` do cookie, ou nada se tiver outra forma. */
export const parsePartyCookie = (raw: string | undefined): { id: string; key: string } | null => {
  if (!raw) return null;
  const [id, key, extra] = raw.split('.');
  if (extra !== undefined || !id || !key || !ROOM_ID_RE.test(id) || !KEY_RE.test(key)) return null;
  return { id, key };
};

const PARTY_PATH = /^\/api\/party\/([A-Za-z0-9_-]{12})(?:\/(join|state|chat|me))?$/;

/**
 * O que o convidado (sem o token do app) pode pedir. O guard do acesso remoto chama isto antes de negar:
 * - entrar com o convite (`POST /api/party/<sala>/join`, o segredo é conferido na rota);
 * - as rotas da própria sala, com a chave de membro no cabeçalho;
 * - o vídeo da sala: exatamente o mesmo caminho e busca que o anfitrião toca, por GET/HEAD, com o cookie.
 */
export const partyGuestAllowed = (rooms: Rooms, c: Context): boolean => {
  const url = new URL(c.req.url);
  const rawPath = url.pathname;
  if (rawPath !== c.req.path) return false;
  const match = PARTY_PATH.exec(rawPath);
  if (match) {
    const [, id, action] = match;
    if (action === 'join') return c.req.method === 'POST';
    return rooms.isMember(id as string, memberKey(c));
  }
  if (c.req.method !== 'GET' && c.req.method !== 'HEAD') return false;
  const cookie = parsePartyCookie(getCookie(c, PARTY_COOKIE));
  if (!cookie || !rooms.isMember(cookie.id, cookie.key)) return false;
  const media = rooms.mediaOf(cookie.id);
  return media?.src.startsWith('/api/') === true && `${rawPath}${url.search}` === media.src;
};

const fail = (c: Context, err: unknown) => {
  if (err instanceof PartyError) return c.json({ error: err.message }, err.status);
  if (err instanceof BodyError) return c.json({ error: err.message }, err.status);
  throw err;
};

/** Assistir junto. Montado em /api/party. */
export const createPartyRoutes = (rooms: Rooms, opts: { trustProxy: boolean }) => {
  const routes = new Hono();

  const cookieFlags = (c: Context) => ({
    httpOnly: true,
    sameSite: 'Strict' as const,
    path: '/api',
    secure: isSecureRequest(c.req.url, c.req.header('X-Forwarded-Proto'), opts.trustProxy),
  });

  /** Anfitrião: só quem já tem acesso ao app chega aqui (o guard não abre esta rota para convidado). */
  routes.post('/', async (c) => {
    try {
      const body = await readJsonObject(c);
      const position = typeof body.position === 'number' && Number.isFinite(body.position) && body.position >= 0 ? body.position : 0;
      const created = rooms.create(parseMedia(body.media), parseName(body.name), { position, playing: body.playing === true });
      return c.json(created, 201);
    } catch (err) {
      return fail(c, err);
    }
  });

  routes.post('/:id/join', async (c) => {
    try {
      const id = c.req.param('id');
      if (!ROOM_ID_RE.test(id)) throw new PartyError('esta sessão terminou', 410);
      const body = await readJsonObject(c);
      const joined = rooms.join(id, body.secret, parseName(body.name));
      setCookie(c, PARTY_COOKIE, `${id}.${joined.memberKey}`, cookieFlags(c));
      return c.json({ memberKey: joined.memberKey, media: rooms.mediaOf(id) }, 201);
    } catch (err) {
      return fail(c, err);
    }
  });

  routes.get('/:id', (c) => {
    try {
      const since = Number(c.req.query('since') ?? 0);
      return c.json(rooms.snapshot(c.req.param('id'), memberKey(c), Number.isSafeInteger(since) && since >= 0 ? since : 0));
    } catch (err) {
      return fail(c, err);
    }
  });

  routes.put('/:id/state', async (c) => {
    try {
      const body = await readJsonObject(c);
      return c.json(rooms.setState(c.req.param('id'), memberKey(c), parseStateInput(body)));
    } catch (err) {
      return fail(c, err);
    }
  });

  routes.post('/:id/chat', async (c) => {
    try {
      const body = await readJsonObject(c);
      return c.json(rooms.say(c.req.param('id'), memberKey(c), parseText(body.text)), 201);
    } catch (err) {
      return fail(c, err);
    }
  });

  routes.delete('/:id/me', (c) => {
    try {
      rooms.leave(c.req.param('id'), memberKey(c));
      deleteCookie(c, PARTY_COOKIE, cookieFlags(c));
      return c.body(null, 204);
    } catch (err) {
      return fail(c, err);
    }
  });

  return routes;
};
