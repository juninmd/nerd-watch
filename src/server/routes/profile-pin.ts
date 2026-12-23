import { Hono, type MiddlewareHandler } from 'hono';
import { getDb } from '../db/database.ts';
import { assertKnownKeys, guardInput, readJsonObject } from '../http/json-body.ts';
import { housePinSet, notePinFailure, parsePin, PIN_HEADER, pinLockedOut, pinMatches, setHousePin } from '../profiles/house-pin.ts';

/** Código que o cliente reconhece para pedir o PIN da casa. */
export const PIN_REQUIRED = 'pin_required';
const TOO_MANY = 'muitas tentativas; espere um minuto';

/**
 * Com PIN da casa, criar, renomear, apagar, marcar como infantil e trocar o próprio PIN pedem o cabeçalho
 * `X-NW-Pin`. Ler a lista e conferir um PIN não pedem.
 */
export const pinGuard: MiddlewareHandler = async (c, next) => {
  if (c.req.method === 'GET' || c.req.path.endsWith('/pin/check')) return next();
  const db = await getDb();
  if (!housePinSet(db)) return next();
  if (pinLockedOut()) return c.json({ error: TOO_MANY }, 429);
  if (await pinMatches(db, c.req.header(PIN_HEADER))) return next();
  notePinFailure();
  return c.json({ error: 'PIN da casa incorreto', code: PIN_REQUIRED }, 403);
};

/** Montado em /api/profiles/pin. */
export const pinRoutes = new Hono();

pinRoutes.put('/', (c) =>
  guardInput(c, async () => {
    const body = await readJsonObject(c);
    assertKnownKeys(body, ['pin']);
    await setHousePin(await getDb(), body.pin === null ? null : parsePin(body.pin));
    return c.json({ pinSet: body.pin !== null });
  }),
);

pinRoutes.post('/check', (c) =>
  guardInput(c, async () => {
    if (pinLockedOut()) return c.json({ error: TOO_MANY }, 429);
    const body = await readJsonObject(c);
    assertKnownKeys(body, ['pin']);
    const pin = typeof body.pin === 'string' ? body.pin : undefined;
    if (await pinMatches(await getDb(), pin)) return c.body(null, 204);
    notePinFailure();
    return c.json({ error: 'PIN da casa incorreto', code: PIN_REQUIRED }, 403);
  }),
);
