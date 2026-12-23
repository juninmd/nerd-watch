import { beforeEach, describe, expect, test } from 'bun:test';
import type { Database } from 'bun:sqlite';
import { openDb } from '../../src/server/db/database.ts';
import { importLibraryCsv } from '../../src/server/providers/library-io/import-csv.ts';
import { exportLibraryCsv } from '../../src/server/providers/library-io/library-csv.ts';
import { listLibrary, upsertLibraryEntry } from '../../src/server/repo/library.ts';
import { upsertTitle } from '../../src/server/repo/titles.ts';
import type { TitleSource } from '../../src/server/types.ts';

const TITLES: Array<[TitleSource, string]> = [
  ['tmdb', '603'],
  ['tvmaze', '82'],
  ['anilist', '20'],
  ['archive', 'night_of_the_living_dead'],
  ['manual', '46f518fc-3ca9-4a73-97ef-365a829bb9f2'],
];

let origin: Database;
let empty: Database;
beforeEach(async () => {
  origin = await openDb(':memory:');
  empty = await openDb(':memory:');
  for (const [source, sourceId] of TITLES) {
    const t = upsertTitle(origin, { source, sourceId, mediaType: 'movie', title: `De ${source}` });
    upsertLibraryEntry(origin, t.id, { watchStatus: 'watched', rating: 8 });
  }
});

const refs = (db: Database) =>
  listLibrary(db)
    .map((i) => `${i.title.source}:${i.title.source_id}:${i.rating}`)
    .sort();

describe('CSV leva a origem do título', () => {
  test('exportar e importar num banco vazio traz de volta todas as origens', () => {
    const report = importLibraryCsv(empty, exportLibraryCsv(listLibrary(origin)));
    expect(report).toMatchObject({ imported: TITLES.length, failed: 0 });
    expect(refs(empty)).toEqual(refs(origin));
  });

  test('reimportar o mesmo arquivo não duplica nada', () => {
    const csv = exportLibraryCsv(listLibrary(origin));
    expect(importLibraryCsv(origin, csv)).toMatchObject({ imported: 0, updated: 0, unchanged: TITLES.length, failed: 0 });
  });

  test('título do acervo de exemplo volta para a mesma biblioteca pelo nome', () => {
    const demo = upsertTitle(origin, { source: 'tmdb', sourceId: 'demo-codice-perdido', mediaType: 'movie', title: 'Códice Perdido' });
    upsertLibraryEntry(origin, demo.id, { watchStatus: 'want' });
    expect(importLibraryCsv(origin, exportLibraryCsv(listLibrary(origin)))).toMatchObject({ unchanged: TITLES.length + 1, failed: 0 });
  });

  test('id que não combina com a origem e canal do Telegram viram erro da linha', () => {
    const report = importLibraryCsv(
      empty,
      ['title,type,status,source,source_id', 'A,tv,want,tvmaze,../x', 'B,tv,want,telegram,abc', 'C,tv,want,constructor,1'].join('\n'),
    );
    expect(report).toMatchObject({ imported: 0, failed: 3 });
    expect(report.errors[0]?.message).toContain('source_id inválido');
  });
});
