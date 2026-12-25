import { Hono, type MiddlewareHandler } from 'hono';
import { getDb } from '../db/database.ts';
import { assertKnownKeys, guardInput, readJsonObject } from '../http/json-body.ts';
import { DEFAULT_PROFILE, PROFILE_HEADER, PROFILE_ID_RE, withProfile } from '../profiles/context.ts';
import { housePinSet } from '../profiles/house-pin.ts';
import { pinGuard, pinRoutes } from './profile-pin.ts';
import {
  ProfileLimitError,
  type ProfileRow,
  createProfile,
  deleteProfile,
  listProfileRows,
  parseProfileInput,
  parseProfilePatch,
  profileExists,
  renameProfile,
} from '../repo/profiles.ts';

/** Código que o cliente reconhece: o perfil guardado no aparelho foi apagado em outro lugar e precisa ser escolhido de novo. */
export const PROFILE_GONE = 'profile_gone';

/**
 * Põe o perfil da requisição no escopo. Sem cabeçalho vale o principal (app antigo, calendário assinado, webhook).
 * Cabeçalho malformado ou de perfil que não existe mais é 409: gravar no perfil errado em silêncio seria pior.
 */
export const profileScope: MiddlewareHandler = async (c, next) => {
  const raw = c.req.header(PROFILE_HEADER);
  // A própria lista de perfis nunca é barrada: é por ela que o cliente se recupera de um perfil apagado.
  if (c.req.path === '/api/profiles' || c.req.path.startsWith('/api/profiles/')) return withProfile(DEFAULT_PROFILE, next);
  if (raw === undefined || raw === '' || raw === DEFAULT_PROFILE) return withProfile(DEFAULT_PROFILE, next);
  if (!PROFILE_ID_RE.test(raw) || !profileExists(await getDb(), raw)) {
    return c.json({ error: 'este perfil não existe mais', code: PROFILE_GONE }, 409);
  }
  return withProfile(raw, next);
};

const FIELDS = ['name', 'kids'] as const;

const profileResponse = (row: ProfileRow) => ({
  id: row.id,
  name: row.name,
  main: row.id === DEFAULT_PROFILE,
  kids: row.kids === 1,
});

/** O principal é de quem cuida da casa: não vira infantil, senão ninguém mais destrava as fontes. */
const MAIN_NOT_KIDS = 'o perfil principal não pode ser infantil';

/** Perfis da casa. Montado em /api/profiles. */
export const profilesRoutes = new Hono();

profilesRoutes.use('*', pinGuard);
profilesRoutes.route('/pin', pinRoutes);

profilesRoutes.get('/', async (c) => {
  const db = await getDb();
  return c.json({ items: listProfileRows(db).map(profileResponse), pinSet: housePinSet(db) });
});

profilesRoutes.post('/', (c) =>
  guardInput(c, async () => {
    const body = await readJsonObject(c);
    assertKnownKeys(body, FIELDS);
    const input = parseProfileInput(body);
    try {
      return c.json(profileResponse(createProfile(await getDb(), input)), 201);
    } catch (err) {
      if (err instanceof ProfileLimitError) return c.json({ error: err.message }, 409);
      throw err;
    }
  }),
);

profilesRoutes.patch('/:id', (c) =>
  guardInput(c, async () => {
    const body = await readJsonObject(c);
    assertKnownKeys(body, FIELDS);
    const input = parseProfilePatch(body);
    if (c.req.param('id') === DEFAULT_PROFILE && input.kids) return c.json({ error: MAIN_NOT_KIDS }, 400);
    const row = renameProfile(await getDb(), c.req.param('id'), input);
    if (!row) return c.json({ error: 'perfil não encontrado' }, 404);
    return c.json(profileResponse(row));
  }),
);

profilesRoutes.delete('/:id', async (c) => {
  const id = c.req.param('id');
  if (id === DEFAULT_PROFILE) return c.json({ error: 'o perfil principal não pode ser apagado' }, 400);
  if (!deleteProfile(await getDb(), id)) return c.json({ error: 'perfil não encontrado' }, 404);
  return c.body(null, 204);
});
