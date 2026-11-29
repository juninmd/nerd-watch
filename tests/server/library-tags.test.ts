import { beforeEach, describe, expect, test } from 'bun:test';
import { openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { exportBackup, importBackup } from '../../src/server/repo/backup.ts';
import { libraryRoutes } from '../../src/server/routes/library.ts';
import type { Database } from 'bun:sqlite';

let db: Database;
beforeEach(() => {
  db = openDb(':memory:');
  resetDbForTests(db);
});

const add = async () => {
  const res = await libraryRoutes.request('/', {
    method: 'POST',
    body: JSON.stringify({ source: 'tmdb', sourceId: '42', mediaType: 'movie', title: 'Filme' }),
  });
  return ((await res.json()) as { titleId: string }).titleId;
};
const patch = (titleId: string, body: unknown) =>
  libraryRoutes.request(`/${titleId}`, { method: 'PATCH', body: JSON.stringify(body) });

describe('tags da biblioteca', () => {
  test('grava normalizado e devolve na listagem (é o que o filtro usa)', async () => {
    const id = await add();
    const res = await patch(id, { tags: [' Terror', 'terror', 'Família '] });
    expect(res.status).toBe(200);
    expect((await res.json()).tags).toEqual(['terror', 'família']);
    const list = await (await libraryRoutes.request('/')).json();
    expect(list.items[0].tags).toEqual(['terror', 'família']);
  });

  test('mudar a nota não apaga as tags; lista vazia limpa', async () => {
    const id = await add();
    await patch(id, { tags: ['anime'] });
    expect((await (await patch(id, { rating: 8 })).json()).tags).toEqual(['anime']);
    expect((await (await patch(id, { tags: [] })).json()).tags).toEqual([]);
  });

  test('recusa tags que não são lista', async () => {
    const id = await add();
    expect((await patch(id, { tags: 'terror' })).status).toBe(400);
  });

  test('vão no backup e voltam na restauração', async () => {
    const id = await add();
    await patch(id, { tags: ['clássico'] });
    const dump = exportBackup(db);
    const fresh = openDb(':memory:');
    importBackup(fresh, JSON.parse(JSON.stringify(dump)));
    resetDbForTests(fresh);
    const list = await (await libraryRoutes.request('/')).json();
    expect(list.items[0].tags).toEqual(['clássico']);
  });
});
