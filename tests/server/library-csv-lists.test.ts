import { describe, expect, test } from 'bun:test';
import type { Database } from 'bun:sqlite';
import { openDb } from '../../src/server/db/database.ts';
import { exportLibraryCsv, parseLibraryCsv } from '../../src/server/providers/library-io/library-csv.ts';
import { importLibraryCsv } from '../../src/server/providers/library-io/import-csv.ts';
import { parseCsv, toCsv } from '../../src/server/providers/library-io/csv.ts';
import { upsertLibraryEntry, listLibrary } from '../../src/server/repo/library.ts';
import { addTitlesToList, createList, getListPage, listNamesByTitle, listSummaries } from '../../src/server/repo/lists.ts';
import { upsertTitle } from '../../src/server/repo/titles.ts';

const setup = (): { db: Database; movieId: string; loneId: string } => {
  const db = openDb(':memory:');
  const movie = upsertTitle(db, { source: 'tmdb', sourceId: '1', mediaType: 'movie', title: 'Filme' });
  upsertLibraryEntry(db, movie.id, { watchStatus: 'want' });
  const lone = upsertTitle(db, { source: 'tmdb', sourceId: '2', mediaType: 'movie', title: 'Sozinho' });
  upsertLibraryEntry(db, lone.id, { watchStatus: 'want' });
  return { db, movieId: movie.id, loneId: lone.id };
};

const exportWithLists = (db: Database): string => exportLibraryCsv(listLibrary(db), listNamesByTitle(db));
const rowFor = (csv: string, title: string): string[] | undefined =>
  parseCsv(csv)
    .map((r) => r.cells)
    .find((cells) => cells[0] === title);

/** CSV mínimo com a coluna "lists" (só title/type/status são obrigatórias). */
const csvWithLists = (rows: string[][]): string => toCsv([['title', 'type', 'status', 'tmdb_id', 'lists'], ...rows]);

const titleIdOf = (db: Database, title: string): string | undefined => listLibrary(db).find((i) => i.title.title === title)?.title_id;

/** Nomes das listas do título (ordem alfabética, como na exportação); sem título, lista vazia. */
const listNamesOf = (db: Database, title: string): string[] => {
  const id = titleIdOf(db, title);
  return (id && listNamesByTitle(db).get(id)) || [];
};

describe('exportação CSV: coluna lists', () => {
  test('o cabeçalho termina com "lists" e títulos sem lista deixam a célula vazia', () => {
    const { db } = setup();
    const csv = exportWithLists(db);
    expect(parseCsv(csv)[0]?.cells.at(-1)).toBe('lists');
    expect(rowFor(csv, 'Sozinho')?.at(-1)).toBe('');
  });

  test('lista os nomes das listas do título separados por " | ", em ordem alfabética', () => {
    const { db, movieId } = setup();
    const z = createList(db, { name: 'Zeta', description: null });
    const a = createList(db, { name: 'alfa', description: null });
    addTitlesToList(db, z.id, [movieId]);
    addTitlesToList(db, a.id, [movieId]);
    expect(rowFor(exportWithLists(db), 'Filme')?.at(-1)).toBe('alfa | Zeta');
  });

  test('nome de lista com vírgula e aspas sai entre aspas e volta igual', () => {
    const { db, movieId } = setup();
    const list = createList(db, { name: 'Ação, "clássicos"', description: null });
    addTitlesToList(db, list.id, [movieId]);
    expect(rowFor(exportWithLists(db), 'Filme')?.at(-1)).toBe('Ação, "clássicos"');
  });

  test('nome de lista que parece fórmula é neutralizado, como as demais células', () => {
    const { db, movieId } = setup();
    const list = createList(db, { name: '=HYPERLINK("http://exemplo.test")', description: null });
    addTitlesToList(db, list.id, [movieId]);
    const cell = rowFor(exportWithLists(db), 'Filme')?.at(-1) ?? '';
    expect(cell.startsWith("'=")).toBe(true);
    expect(cell.startsWith('=')).toBe(false);
  });

  test('o arquivo com a coluna nova continua importando sem erro de linha e a leitura expõe os nomes das listas', () => {
    const { db, movieId } = setup();
    const list = createList(db, { name: 'Noite', description: null });
    addTitlesToList(db, list.id, [movieId]);
    const report = parseLibraryCsv(exportWithLists(db));
    expect(report.errors).toEqual([]);
    expect(report.rows.map((r) => r.title).sort()).toEqual(['Filme', 'Sozinho']);
    expect(report.rows.find((r) => r.title === 'Filme')?.lists).toEqual(['Noite']);
    expect(report.rows.find((r) => r.title === 'Sozinho')?.lists).toEqual([]);
  });

  test('exportar sem o mapa de listas continua funcionando (coluna vazia)', () => {
    const { db } = setup();
    expect(rowFor(exportLibraryCsv(listLibrary(db)), 'Filme')?.at(-1)).toBe('');
  });
});

describe('leitura da coluna lists', () => {
  test('aparada, sem vazios nem repetidos (a primeira forma vale, sem diferenciar caixa)', () => {
    const report = parseLibraryCsv(csvWithLists([['Filme', 'movie', 'want', '1', '  Noite  | | Terror |Noite| noite | ']]));
    expect(report.errors).toEqual([]);
    expect(report.rows[0]?.lists).toEqual(['Noite', 'Terror']);
  });

  test('coluna ausente no arquivo vira undefined; presente e vazia vira lista vazia', () => {
    const semColuna = parseLibraryCsv('title,type,status,tmdb_id\r\nFilme,movie,want,1');
    expect(semColuna.errors).toEqual([]);
    expect(semColuna.rows[0]?.lists).toBeUndefined();
    const vazia = parseLibraryCsv(csvWithLists([['Filme', 'movie', 'want', '1', '']]));
    expect(vazia.rows[0]?.lists).toEqual([]);
  });

  test('nome longo demais ou com quebra de linha recusa a linha, sem derrubar as outras', () => {
    const report = parseLibraryCsv(
      csvWithLists([
        ['Bom', 'movie', 'want', '1', 'Noite'],
        ['Longo', 'movie', 'want', '2', 'x'.repeat(81)],
        ['Quebrado', 'movie', 'want', '3', 'Noite\nTerror'],
      ]),
    );
    expect(report.rows.map((r) => r.title)).toEqual(['Bom']);
    expect(report.errors.map((e) => e.row)).toEqual([3, 4]);
    expect(report.errors[0]?.message).toContain('80');
  });

  test('nomes demais numa linha só recusam a linha', () => {
    const muitos = Array.from({ length: 101 }, (_, i) => `Lista ${i + 1}`).join(' | ');
    const report = parseLibraryCsv(
      csvWithLists([
        ['Muitos', 'movie', 'want', '1', muitos],
        ['Bom', 'movie', 'want', '2', 'Noite'],
      ]),
    );
    expect(report.rows.map((r) => r.title)).toEqual(['Bom']);
    expect(report.errors).toEqual([{ row: 2, message: expect.stringContaining('100') }]);
  });
});

describe('importação CSV: coluna lists', () => {
  test('cria as listas que faltam e põe cada título nas suas', () => {
    const db = openDb(':memory:');
    const report = importLibraryCsv(
      db,
      csvWithLists([
        ['Filme', 'movie', 'want', '10', 'Noite | Terror'],
        ['Série', 'tv', 'watching', '11', 'Noite'],
        ['Sozinho', 'movie', 'want', '12', ''],
      ]),
    );
    expect(report).toMatchObject({ imported: 3, updated: 0, unchanged: 0, failed: 0 });
    expect(listNamesOf(db, 'Filme')).toEqual(['Noite', 'Terror']);
    expect(listNamesOf(db, 'Série')).toEqual(['Noite']);
    expect(listNamesOf(db, 'Sozinho')).toEqual([]);
    expect(listSummaries(db, { limit: 10, offset: 0, containsTitleId: null }).items.map((l) => l.name)).toEqual(['Noite', 'Terror']);
  });

  test('reusa a lista existente de mesmo nome (sem diferenciar caixa), sem duplicar', () => {
    const db = openDb(':memory:');
    const existente = createList(db, { name: 'noite', description: null });
    const report = importLibraryCsv(db, csvWithLists([['Filme', 'movie', 'want', '10', 'Noite | Terror']]));
    expect(report.errors).toEqual([]);
    const page = listSummaries(db, { limit: 10, offset: 0, containsTitleId: null });
    expect(page.total).toBe(2);
    expect(page.items.map((l) => l.name)).toEqual(['noite', 'Terror']);
    expect(getListPage(db, existente.id, { limit: 10, offset: 0 })?.items.map((i) => i.titleId)).toHaveLength(1);
    expect(getListPage(db, existente.id, { limit: 10, offset: 0 })?.items[0]?.titleId).toBe(titleIdOf(db, 'Filme'));
    expect(listNamesOf(db, 'Filme')).toEqual(['noite', 'Terror']);
  });

  test('linha idêntica à gravada (unchanged) ainda aplica a lista, e reimportar não duplica o item', () => {
    const db = openDb(':memory:');
    const t = upsertTitle(db, { source: 'tmdb', sourceId: '20', mediaType: 'movie', title: 'Filme' });
    upsertLibraryEntry(db, t.id, { watchStatus: 'want' });
    const csv = csvWithLists([['Filme', 'movie', 'want', '20', 'Noite']]);

    const report = importLibraryCsv(db, csv);
    expect(report).toMatchObject({ imported: 0, updated: 0, unchanged: 1, failed: 0 });
    expect(listNamesOf(db, 'Filme')).toEqual(['Noite']);

    const again = importLibraryCsv(db, csv);
    expect(again).toMatchObject({ imported: 0, updated: 0, unchanged: 1, failed: 0 });
    const [lista] = listSummaries(db, { limit: 10, offset: 0, containsTitleId: null }).items;
    expect(lista && getListPage(db, lista.id, { limit: 10, offset: 0 })?.total).toBe(1);
  });

  test('linha alterada também ganha a lista, e a coluna não tira o título de lista nenhuma', () => {
    const { db, movieId } = setup();
    const antiga = createList(db, { name: 'Antiga', description: null });
    addTitlesToList(db, antiga.id, [movieId]);
    const report = importLibraryCsv(db, csvWithLists([['Filme', 'movie', 'watched', '1', 'Nova']]));
    expect(report).toMatchObject({ updated: 1, failed: 0 });
    expect(listNamesOf(db, 'Filme')).toEqual(['Antiga', 'Nova']);
  });

  test('arquivo antigo, sem a coluna lists, importa como antes e não mexe nas listas', () => {
    const { db, movieId } = setup();
    const guardada = createList(db, { name: 'Guardada', description: null });
    addTitlesToList(db, guardada.id, [movieId]);
    const report = importLibraryCsv(db, 'title,type,status,tmdb_id\r\nFilme,movie,watched,1');
    expect(report).toMatchObject({ updated: 1, failed: 0 });
    expect(listNamesOf(db, 'Filme')).toEqual(['Guardada']);
    expect(listSummaries(db, { limit: 10, offset: 0, containsTitleId: null }).total).toBe(1);
  });

  test('nome de lista com cara de fórmula volta sem o apóstrofo da exportação', () => {
    const { db, movieId } = setup();
    const nome = '=HYPERLINK("http://exemplo.test")';
    const list = createList(db, { name: nome, description: null });
    addTitlesToList(db, list.id, [movieId]);
    const target = openDb(':memory:');
    const report = importLibraryCsv(target, exportWithLists(db));
    expect(report.errors).toEqual([]);
    expect(listNamesOf(target, 'Filme')).toEqual([nome]);
  });
});

describe('ida e volta: exportar, importar num banco vazio, listas de volta', () => {
  test('as listas voltam com os mesmos nomes e títulos; reexportar reproduz a célula', () => {
    const { db, movieId } = setup();
    const z = createList(db, { name: 'Zeta', description: null });
    const a = createList(db, { name: 'alfa', description: null });
    addTitlesToList(db, z.id, [movieId]);
    addTitlesToList(db, a.id, [movieId]);

    const target = openDb(':memory:');
    const report = importLibraryCsv(target, exportWithLists(db));
    expect(report.errors).toEqual([]);
    expect(report.imported).toBe(2);
    expect(listNamesOf(target, 'Filme')).toEqual(['alfa', 'Zeta']);
    expect(listNamesOf(target, 'Sozinho')).toEqual([]);
    expect(rowFor(exportWithLists(target), 'Filme')?.at(-1)).toBe('alfa | Zeta');

    // Reimportar o mesmo arquivo: tudo unchanged e nenhuma lista duplicada.
    const again = importLibraryCsv(target, exportWithLists(db));
    expect(again).toMatchObject({ imported: 0, updated: 0, unchanged: 2, failed: 0 });
    expect(listNamesOf(target, 'Filme')).toEqual(['alfa', 'Zeta']);
    expect(listSummaries(target, { limit: 10, offset: 0, containsTitleId: null }).total).toBe(2);
  });
});

describe('nome de lista com "|" (o separador da coluna)', () => {
  test('ida e volta: a lista "Marvel | DC" volta como uma lista só, com o mesmo nome', () => {
    const { db, movieId } = setup();
    const nome = 'Marvel | DC';
    const outra = createList(db, { name: 'Noite', description: null });
    const list = createList(db, { name: nome, description: null });
    addTitlesToList(db, list.id, [movieId]);
    addTitlesToList(db, outra.id, [movieId]);

    const target = openDb(':memory:');
    const report = importLibraryCsv(target, exportWithLists(db));
    expect(report.errors).toEqual([]);
    expect(listNamesOf(target, 'Filme')).toEqual([nome, 'Noite']);
    expect(listSummaries(target, { limit: 10, offset: 0, containsTitleId: null }).items.map((l) => l.name)).toEqual([nome, 'Noite']);
    // Reexportar reproduz a mesma célula.
    expect(rowFor(exportWithLists(target), 'Filme')?.at(-1)).toBe(rowFor(exportWithLists(db), 'Filme')?.at(-1));
  });

  test('barra invertida no nome também volta igual', () => {
    const { db, movieId } = setup();
    const nome = 'AC\\DC \\| fim\\';
    const list = createList(db, { name: nome, description: null });
    addTitlesToList(db, list.id, [movieId]);
    const target = openDb(':memory:');
    expect(importLibraryCsv(target, exportWithLists(db)).errors).toEqual([]);
    expect(listNamesOf(target, 'Filme')).toEqual([nome]);
  });

  test('"\\|" escrito à mão numa planilha é um "|" literal; "|" solto continua separando', () => {
    const report = parseLibraryCsv(csvWithLists([['Filme', 'movie', 'want', '1', 'Marvel \\| DC | Noite']]));
    expect(report.errors).toEqual([]);
    expect(report.rows[0]?.lists).toEqual(['Marvel | DC', 'Noite']);
  });

  test('arquivo exportado antes do escape: barra invertida solta continua sendo texto', () => {
    const report = parseLibraryCsv(csvWithLists([['Filme', 'movie', 'want', '1', 'AC\\DC | fim\\']]));
    expect(report.errors).toEqual([]);
    expect(report.rows[0]?.lists).toEqual(['AC\\DC', 'fim\\']);
  });
});
