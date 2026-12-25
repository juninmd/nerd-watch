import type { Database } from 'bun:sqlite';

export const TITLE_SEARCH_LIMIT_MAX = 500;

/** Ano isolado na busca ("duna 2021") vira filtro de data, não palavra. */
const YEAR = /^(18[89]\d|19\d\d|20\d\d|21\d\d)$/;

export interface ParsedTitleQuery {
  /** Expressão MATCH do FTS5; vazia quando a busca só tinha ano. */
  match: string;
  year: string | null;
}

/**
 * Cada palavra vira um termo com prefixo entre aspas ("mister"* acha "mistério"): o texto digitado
 * nunca chega cru ao MATCH, então aspas, parênteses, AND/OR/NEAR e asterisco não viram sintaxe.
 */
export const parseTitleQuery = (raw: string): ParsedTitleQuery => {
  const words = raw.normalize('NFC').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const year = words.find((w) => YEAR.test(w)) ?? null;
  const terms = words.filter((w) => w !== year).map((w) => `"${w}"*`);
  return { match: terms.join(' '), year };
};

/**
 * Ids dos títulos que batem com a busca, do mais relevante para o menos. Nome pesa mais que
 * nome original, que pesa mais que gênero, que pesa mais que sinopse (bm25 com pesos por coluna).
 */
export const searchTitleIds = (db: Database, raw: string, limit = 200): string[] => {
  const { match, year } = parseTitleQuery(raw);
  if (!match && !year) return [];
  const cap = Math.min(Math.max(1, Math.trunc(limit)), TITLE_SEARCH_LIMIT_MAX);
  if (!match) {
    return db
      .query<{ id: string }, [string, number]>(`SELECT id FROM titles WHERE substr(release_date, 1, 4) = ? ORDER BY title LIMIT ?`)
      .all(year as string, cap)
      .map((r) => r.id);
  }
  const yearFilter = year ? 'AND substr(t.release_date, 1, 4) = ?' : '';
  const params: Array<string | number> = year ? [match, year, cap] : [match, cap];
  return db
    .query<{ id: string }, Array<string | number>>(
      `SELECT t.id FROM titles_fts f JOIN titles t ON t.rowid = f.rowid
       WHERE titles_fts MATCH ? ${yearFilter}
       ORDER BY bm25(titles_fts, 10.0, 8.0, 3.0, 1.0) LIMIT ?`,
    )
    .all(...params)
    .map((r) => r.id);
};
