import type { Database } from 'bun:sqlite';
import { ValidationError } from '../../lib/validation-error.ts';
import { getLibraryEntryByTitle, type LibraryItem, listLibrary, upsertLibraryEntry } from '../../repo/library.ts';
import { addTitlesToList, createList, listAllLists } from '../../repo/lists.ts';
import { findTitleBySource, upsertTitle } from '../../repo/titles.ts';
import type { LibraryEntryRow, MediaType, TitleRow, WatchStatus } from '../../types.ts';
import type { RowError } from './common.ts';
import { type ParsedLibraryRow, parseLibraryCsv } from './library-csv.ts';

export interface LibraryImportReport {
  /** Títulos novos na lista. */
  imported: number;
  /** Entradas que já existiam e mudaram. */
  updated: number;
  /** Entradas que já estavam exatamente assim: reimportar o mesmo arquivo cai aqui. */
  unchanged: number;
  /** Linhas recusadas (o mesmo número de `errors`). */
  failed: number;
  errors: RowError[];
}

/** Falha de uma linha (não do arquivo): vira RowError e a importação segue. */
class RowFailure extends Error {}
const fail = (message: string): never => {
  throw new RowFailure(message);
};

/** Chave de casamento por nome: tipo e título sem diferença de caixa, espaço nas pontas ou forma Unicode. */
const nameKey = (type: MediaType, title: string): string => JSON.stringify([type, title.normalize('NFC').trim().toLowerCase()]);

/** Chave de casamento de nome de lista: a mesma normalização de `nameKey`, sem o tipo. */
const listNameKey = (name: string): string => name.normalize('NFC').trim().toLowerCase();

const yearOf = (item: LibraryItem): string => item.title.release_date?.slice(0, 4) ?? '';

const indexByName = (items: LibraryItem[]): Map<string, LibraryItem[]> => {
  const index = new Map<string, LibraryItem[]>();
  for (const item of items) {
    const key = nameKey(item.title.media_type, item.title.title);
    const list = index.get(key);
    if (list) list.push(item);
    else index.set(key, [item]);
  }
  return index;
};

/** Campos ausentes (undefined) não entram na comparação nem na gravação: a coluna não veio no arquivo. */
const sameEntry = (entry: LibraryEntryRow, next: Patch): boolean =>
  entry.watch_status === next.watchStatus &&
  (next.rating === undefined || entry.rating === next.rating) &&
  (next.notes === undefined || entry.notes === next.notes) &&
  (next.currentSeason === undefined || entry.current_season === next.currentSeason) &&
  (next.currentEpisode === undefined || entry.current_episode === next.currentEpisode);

/** O que gravar. Campo `undefined` = manter o valor atual (o repositório trata undefined assim). */
interface Patch {
  watchStatus: WatchStatus;
  rating?: number | null;
  notes?: string | null;
  currentSeason?: number | null;
  currentEpisode?: number | null;
}

/**
 * Aplica um CSV de biblioteca. Idempotente: a chave é a identidade da linha (tmdb_id, ou source + source_id); sem ela, casa
 * com um título que já está na biblioteca por nome+tipo+ano, e nunca cria identidade inventada. O que está no arquivo é o estado final
 * (sobrescreve status, nota, notas e progresso). A coluna "lists", quando presente, só acrescenta: cria as listas que
 * faltam e põe o título nelas, sem tirar de nenhuma outra. Linhas ruins viram erro e as boas são gravadas, numa transação só.
 */
export const importLibraryCsv = (db: Database, text: string): LibraryImportReport => {
  const { rows, errors } = parseLibraryCsv(text);
  const byName = rows.some((r) => r.ref === null) ? indexByName(listLibrary(db)) : new Map<string, LibraryItem[]>();
  const report: LibraryImportReport = { imported: 0, updated: 0, unchanged: 0, failed: 0, errors: [...errors] };
  const touched = new Set<string>();
  // Nome de lista normalizado -> id da primeira lista com esse nome (ordem alfabética): reusar, não duplicar lista.
  const listIdsByName = new Map<string, string>();
  for (const list of listAllLists(db)) {
    const key = listNameKey(list.name);
    if (!listIdsByName.has(key)) listIdsByName.set(key, list.id);
  }

  db.transaction(() => {
    for (const row of rows) {
      try {
        const target = resolveTitle(db, row, byName) ?? createTitle(db, row);
        if (touched.has(target.id)) fail('linha duplicada no arquivo: a primeira ocorrência vale');
        touched.add(target.id);
        const patch = toPatch(row);
        const entry = getLibraryEntryByTitle(db, target.id);
        // Antes do atalho de "nada mudou": a linha pode estar igual nos campos da entrada e mesmo assim
        // trazer lista nova (ou uma lista que o banco ainda não tem) para o título.
        applyListMemberships(db, target.id, row.lists, listIdsByName);
        if (entry && sameEntry(entry, patch)) {
          report.unchanged++;
          continue;
        }
        upsertLibraryEntry(db, target.id, patch);
        if (entry) report.updated++;
        else report.imported++;
      } catch (err) {
        if (!(err instanceof RowFailure)) throw err;
        report.errors.push({ row: row.row, message: err.message });
      }
    }
  })();

  report.errors.sort((a, b) => a.row - b.row);
  report.failed = report.errors.length;
  return report;
};

const createTitle = (db: Database, row: ParsedLibraryRow): TitleRow => {
  if (!row.ref) return fail('linha sem identidade de catálogo');
  return upsertTitle(db, { ...row.ref, mediaType: row.type, title: row.title });
};

/** Título já existente para a linha, ou null quando a linha cria um título novo. Recusa o que não casa com certeza. */
const resolveTitle = (db: Database, row: ParsedLibraryRow, byName: Map<string, LibraryItem[]>): TitleRow | null => {
  if (row.ref) {
    const found = findTitleBySource(db, row.ref.source, row.ref.sourceId);
    if (found && found.media_type !== row.type) fail(`este ${row.ref.source === 'tmdb' ? 'tmdb_id' : 'source_id'} já está na biblioteca como outro tipo (filme ou série)`);
    return found;
  }
  // Sem ano na linha, casa só pelo nome e tipo; com ano, o ano precisa bater também.
  const matches = (byName.get(nameKey(row.type, row.title)) ?? []).filter((item) => row.year === null || yearOf(item) === row.year);
  if (matches.length === 0) fail('sem tmdb_id e nenhum título da biblioteca com este nome, tipo e ano: inclua tmdb_id');
  if (matches.length > 1) fail('ambíguo: mais de um título da biblioteca com este nome, tipo e ano; inclua tmdb_id');
  return matches[0]?.title ?? null;
};

const toPatch = (row: ParsedLibraryRow): Patch => {
  const patch: Patch = { watchStatus: row.status };
  if (row.rating !== undefined) patch.rating = row.rating;
  if (row.notes !== undefined) patch.notes = row.notes;
  if (row.currentSeason !== undefined) patch.currentSeason = row.currentSeason;
  if (row.currentEpisode !== undefined) patch.currentEpisode = row.currentEpisode;
  return patch;
};

/**
 * Põe o título nas listas nomeadas pela linha, criando as que faltam. Coluna ausente (`undefined`) ou vazia não mexe
 * em nada, e nunca tira o título de lista alguma. Idempotente: quem já está na lista continua onde estava.
 * Recusa vira erro da linha, como as demais.
 */
const applyListMemberships = (db: Database, titleId: string, names: string[] | undefined, listIdsByName: Map<string, string>): void => {
  for (const name of names ?? []) {
    const key = listNameKey(name);
    let listId = listIdsByName.get(key);
    if (listId === undefined) {
      listId = createList(db, { name, description: null }).id;
      listIdsByName.set(key, listId);
    }
    try {
      addTitlesToList(db, listId, [titleId]);
    } catch (err) {
      if (err instanceof ValidationError) fail(err.message);
      throw err;
    }
  }
};
