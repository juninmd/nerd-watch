import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import type { Database } from 'bun:sqlite';
import { openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { importLibraryCsv } from '../../src/server/providers/library-io/import-csv.ts';
import { listDiary, listLibraryHistory } from '../../src/server/repo/library-history.ts';
import { libraryRoutes } from '../../src/server/routes/library.ts';

let db: Database;
const page = { limit: 20, offset: 0 };
/** AniList: não dispara o enriquecimento da TVmaze (sem rede no teste). */
const add = async (sourceId: string, body: Record<string, unknown>): Promise<string> => {
  const res = await libraryRoutes.request('/', {
    method: 'POST',
    body: JSON.stringify({ source: 'anilist', sourceId, mediaType: 'tv', title: `Série ${sourceId}`, ...body }),
  });
  expect(res.status).toBe(201);
  return (await res.json()).titleId;
};

beforeEach(() => {
  db = openDb(':memory:');
  resetDbForTests(db);
});
afterEach(() => resetDbForTests());

/** Marcar "Assistido" numa ficha que ainda não está na lista cria a entrada já terminada. */
describe('título que entra na lista já com status', () => {
  test('entrar como assistido aparece no diário', async () => {
    await add('1', { watchStatus: 'watched' });
    expect(listDiary(db, page).items).toMatchObject([{ title: 'Série 1' }]);
  });

  test('entrar como assistindo registra o início; "quero ver" só a inclusão', async () => {
    const kinds = (id: string) => listLibraryHistory(db, id, page).items.map((e) => e.kind);
    expect(kinds(await add('2', { watchStatus: 'watching' }))).toEqual(['started', 'added']);
    expect(kinds(await add('3', { watchStatus: 'want' }))).toEqual(['added']);
  });

  test('importar uma planilha não inventa que tudo terminou hoje', () => {
    importLibraryCsv(db, 'title,type,status,tmdb_id\nMatrix,movie,watched,603\n');
    expect(listDiary(db, page).total).toBe(0);
  });
});
