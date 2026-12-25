import { Hono } from 'hono';
import { getDb } from '../db/database.ts';
import { guardInput, readJsonObject } from '../http/json-body.ts';
import { httpsUrlOrNull } from '../lib/catalog-text.ts';
import { ValidationError } from '../lib/validation-error.ts';
import { getLibraryItemByTitle, upsertLibraryEntry } from '../repo/library.ts';
import { type ManualTitleFields, updateManualTitle, upsertTitle } from '../repo/titles.ts';
import { libraryItemResponse } from './library.ts';

/** Títulos que nenhum catálogo acha (curta da família, filme de festival): criados e editados à mão. */
export const manualTitleRoutes = new Hono();

const TITLE_MAX = 200;
const OVERVIEW_MAX = 2000;
const URL_MAX = 2048;
const FIRST_FILM_YEAR = 1870;

/**
 * Valida o corpo. Ano só até o atual: um ano futuro viraria 1º de janeiro e apareceria como estreia falsa
 * na Agenda. Pôster só https (o navegador nunca recebe outro esquema).
 */
export const parseManualTitle = (body: Record<string, unknown>, now = new Date()): ManualTitleFields => {
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  if (!title || title.length > TITLE_MAX) throw new ValidationError(`title é obrigatório (até ${TITLE_MAX} caracteres)`);
  if (body.mediaType !== 'movie' && body.mediaType !== 'tv') throw new ValidationError('mediaType deve ser movie ou tv');
  const year = body.year;
  if (year !== undefined && year !== null && (!Number.isInteger(year) || (year as number) < FIRST_FILM_YEAR || (year as number) > now.getFullYear())) {
    throw new ValidationError(`year deve ser inteiro de ${FIRST_FILM_YEAR} a ${now.getFullYear()}`);
  }
  const overview = typeof body.overview === 'string' ? body.overview.trim().slice(0, OVERVIEW_MAX) || null : null;
  const rawPoster = typeof body.posterUrl === 'string' ? body.posterUrl.trim() : '';
  const posterPath = rawPoster && rawPoster.length <= URL_MAX ? httpsUrlOrNull(rawPoster) : null;
  if (rawPoster && !posterPath) throw new ValidationError('posterUrl deve ser um endereço https');
  return { title, mediaType: body.mediaType, overview, posterPath, releaseDate: typeof year === 'number' ? `${year}-01-01` : null };
};

manualTitleRoutes.post('/', (c) =>
  guardInput(c, async () => {
    const fields = parseManualTitle(await readJsonObject(c, 16 * 1024));
    const db = await getDb();
    const title = upsertTitle(db, { source: 'manual', sourceId: crypto.randomUUID(), ...fields });
    return c.json(libraryItemResponse(upsertLibraryEntry(db, title.id, { watchStatus: 'want' })), 201);
  }),
);

manualTitleRoutes.get('/:sourceId', async (c) => {
  const db = await getDb();
  const row = db.query<{ id: string }, [string]>("SELECT id FROM titles WHERE source = 'manual' AND source_id = ?").get(c.req.param('sourceId'));
  const item = row ? getLibraryItemByTitle(db, row.id) : null;
  if (!item) return c.json({ error: 'título manual não encontrado' }, 404);
  return c.json({ ...libraryItemResponse(item), overview: item.title.overview });
});

manualTitleRoutes.patch('/:sourceId', (c) =>
  guardInput(c, async () => {
    const fields = parseManualTitle(await readJsonObject(c, 16 * 1024));
    const db = await getDb();
    const title = updateManualTitle(db, c.req.param('sourceId'), fields);
    const item = title ? getLibraryItemByTitle(db, title.id) : null;
    if (!item) return c.json({ error: 'título manual não encontrado' }, 404);
    return c.json({ ...libraryItemResponse(item), overview: item.title.overview });
  }),
);
