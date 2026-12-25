import { beforeEach, describe, expect, test } from 'bun:test';
import type { Database } from 'bun:sqlite';
import { openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { listLibrary, listLibraryPage, upsertLibraryEntry } from '../../src/server/repo/library.ts';
import { upsertTitle } from '../../src/server/repo/titles.ts';
import { libraryRoutes } from '../../src/server/routes/library.ts';
import type { WatchStatus } from '../../src/server/types.ts';

let db: Database;

beforeEach(() => {
  db = openDb(':memory:');
  resetDbForTests(db);
});

/** `n` entradas sintéticas; a cada três, uma "watched". */
const seed = (n: number) => {
  for (let i = 0; i < n; i++) {
    const t = upsertTitle(db, { source: 'tmdb', sourceId: `p-${i}`, mediaType: 'movie', title: `Título ${i}` });
    const watchStatus: WatchStatus = i % 3 === 0 ? 'watched' : 'want';
    upsertLibraryEntry(db, t.id, { watchStatus });
  }
};

const get = async (query: string) => {
  const res = await libraryRoutes.request(`/${query}`);
  return { status: res.status, body: await res.json() };
};

describe('GET /api/library paginado', () => {
  test('limit=60&offset=60 traz a segunda página, total de 130, sem repetir a primeira', async () => {
    seed(130);
    const first = await get('?limit=60&offset=0');
    const second = await get('?limit=60&offset=60');
    expect(second.status).toBe(200);
    expect(second.body.items).toHaveLength(60);
    expect(second.body).toMatchObject({ total: 130, limit: 60, offset: 60 });
    const firstIds = new Set(first.body.items.map((i: { id: string }) => i.id));
    expect(second.body.items.some((i: { id: string }) => firstIds.has(i.id))).toBe(false);
    const third = await get('?limit=60&offset=120');
    expect(third.body.items).toHaveLength(10);
  });

  test('só limit usa offset 0; só offset usa o padrão de 60', async () => {
    seed(70);
    expect((await get('?limit=5')).body).toMatchObject({ limit: 5, offset: 0, total: 70 });
    const onlyOffset = await get('?offset=0');
    expect(onlyOffset.body.items).toHaveLength(60);
    expect(onlyOffset.body.limit).toBe(60);
  });

  test('status=watched pagina e conta só os assistidos', async () => {
    seed(30);
    const { body } = await get('?status=watched&limit=4&offset=8');
    expect(body.total).toBe(10);
    expect(body.items).toHaveLength(2);
    expect(body.items.every((i: { watchStatus: string }) => i.watchStatus === 'watched')).toBe(true);
  });

  test('limit e offset inválidos respondem 400', async () => {
    seed(1);
    for (const q of ['?limit=0', '?limit=201', '?offset=-1', '?limit=abc', '?limit=', '?limit=2.5']) {
      const { status, body } = await get(q);
      expect(status).toBe(400);
      expect(body.error).toMatch(/limit|offset/);
    }
    expect((await get('?limit=0')).body.error).toBe('limit deve ser inteiro entre 1 e 200');
  });

  test('sem limit nem offset continua devolvendo tudo, agora com total', async () => {
    seed(75);
    const { body } = await get('');
    expect(body.items).toHaveLength(75);
    expect(body.total).toBe(75);
    expect(body.limit).toBeUndefined();
  });

  test('ordem estável quando várias entradas têm o mesmo updated_at', () => {
    seed(25);
    db.query(`UPDATE library_entries SET updated_at = '2026-01-01T00:00:00.000Z'`).run();
    const paged = [0, 7, 14, 21].flatMap((offset) => listLibraryPage(db, { limit: 7, offset }).items.map((i) => i.id));
    expect(paged).toHaveLength(25);
    expect(new Set(paged).size).toBe(25);
    expect(paged).toEqual(listLibrary(db).map((i) => i.id));
  });
});
