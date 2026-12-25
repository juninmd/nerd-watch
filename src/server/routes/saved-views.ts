import { Hono } from 'hono';
import { getDb } from '../db/database.ts';
import { applyLibraryQuery } from '../../client/library/library-filter.ts';
import { listLibrary } from '../repo/library.ts';
import { libraryItemResponse } from './library.ts';
import { createSavedView, deleteSavedView, listSavedViews, updateSavedView } from '../repo/saved-views.ts';
import { parseViewName, parseViewQuery } from '../saved-views/schema.ts';
import { assertKnownKeys, guardInput, readJsonObject } from '../http/json-body.ts';

/** Visões salvas da biblioteca (nome + combinação de filtro, ordem e layout). Montado em /api/views. */
export const savedViewsRoutes = new Hono();

const VIEW_FIELDS = ['name', 'query'] as const;

savedViewsRoutes.get('/', async (c) => c.json({ items: listSavedViews(await getDb()) }));

/** Listas inteligentes: só id, contagem e até 4 capas por visão. O filtro puro roda aqui, então a biblioteca inteira não viaja. */
savedViewsRoutes.get('/smart', async (c) => {
  const db = await getDb();
  const views = listSavedViews(db);
  const library = views.length ? listLibrary(db).map(libraryItemResponse) : [];
  const items = views.map((v) => {
    const matched = applyLibraryQuery(library, v.query);
    return { id: v.id, count: matched.length, covers: matched.slice(0, 4).map((i) => i.title.posterUrl) };
  });
  return c.json({ items });
});

savedViewsRoutes.post('/', (c) =>
  guardInput(c, async () => {
    const body = await readJsonObject(c);
    assertKnownKeys(body, VIEW_FIELDS);
    const view = createSavedView(await getDb(), { name: parseViewName(body.name), query: parseViewQuery(body.query) });
    return c.json(view, 201);
  }),
);

savedViewsRoutes.patch('/:id', (c) =>
  guardInput(c, async () => {
    const body = await readJsonObject(c);
    assertKnownKeys(body, VIEW_FIELDS);
    const patch: { name?: string; query?: ReturnType<typeof parseViewQuery> } = {};
    if (body.name !== undefined) patch.name = parseViewName(body.name);
    if (body.query !== undefined) patch.query = parseViewQuery(body.query);
    const view = updateSavedView(await getDb(), c.req.param('id'), patch);
    if (!view) return c.json({ error: 'visão não encontrada' }, 404);
    return c.json(view);
  }),
);

savedViewsRoutes.delete('/:id', async (c) => {
  if (!deleteSavedView(await getDb(), c.req.param('id'))) return c.json({ error: 'visão não encontrada' }, 404);
  return c.body(null, 204);
});
