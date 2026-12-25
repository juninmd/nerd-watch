import type { Database } from 'bun:sqlite';

/**
 * Índice FTS5 sobre `titles` (nome, nome original, sinopse e gêneros), sem acento e sem caixa.
 * É "external content": o texto mora só em `titles`, e os gatilhos mantêm o índice em dia.
 * As migrações que recriam `titles` (titles_new → titles) apagam os gatilhos e podem trocar os
 * rowids; por isso este passo roda depois delas em toda abertura e reconstrói o índice inteiro,
 * o que leva poucos milissegundos mesmo com milhares de títulos.
 */
export const ensureTitlesFts = (db: Database): void => {
  db.exec(`
    CREATE VIRTUAL TABLE IF NOT EXISTS titles_fts USING fts5(
      title, original_title, overview, genres,
      content='titles', content_rowid='rowid',
      tokenize='unicode61 remove_diacritics 2'
    );
    CREATE TRIGGER IF NOT EXISTS titles_fts_ai AFTER INSERT ON titles BEGIN
      INSERT INTO titles_fts(rowid, title, original_title, overview, genres)
      VALUES (new.rowid, new.title, new.original_title, new.overview, new.genres);
    END;
    CREATE TRIGGER IF NOT EXISTS titles_fts_ad AFTER DELETE ON titles BEGIN
      INSERT INTO titles_fts(titles_fts, rowid, title, original_title, overview, genres)
      VALUES ('delete', old.rowid, old.title, old.original_title, old.overview, old.genres);
    END;
    CREATE TRIGGER IF NOT EXISTS titles_fts_au AFTER UPDATE OF title, original_title, overview, genres ON titles BEGIN
      INSERT INTO titles_fts(titles_fts, rowid, title, original_title, overview, genres)
      VALUES ('delete', old.rowid, old.title, old.original_title, old.overview, old.genres);
      INSERT INTO titles_fts(rowid, title, original_title, overview, genres)
      VALUES (new.rowid, new.title, new.original_title, new.overview, new.genres);
    END;
  `);
  db.exec(`INSERT INTO titles_fts(titles_fts) VALUES ('rebuild');`);
};
