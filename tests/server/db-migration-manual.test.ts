import type { Database } from 'bun:sqlite';
import { afterEach, describe, expect, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDb } from '../../src/server/db/database.ts';

let dir = '';
afterEach(() => dir && rmSync(dir, { recursive: true, force: true }));

const insertManual = (db: Database) =>
  db
    .query(
      "INSERT INTO titles (id, source, source_id, media_type, title, created_at) VALUES ('m1', 'manual', 'x', 'movie', 'Curta da família', '2026-01-01')",
    )
    .run();

describe('fonte manual', () => {
  test('banco novo aceita título manual', () => {
    const db = openDb(':memory:');
    expect(() => insertManual(db)).not.toThrow();
  });

  // Banco de quem já usa o app: o CHECK antigo recusava 'manual'. A migração recria a tabela sem perder nada.
  test('banco antigo migra mantendo títulos, colunas e a ligação com a biblioteca', () => {
    dir = mkdtempSync(join(tmpdir(), 'nw-'));
    const path = join(dir, 'old.db');
    const first = openDb(path);
    const sql = first.query<{ sql: string }, []>("SELECT sql FROM sqlite_master WHERE name = 'titles'").get()?.sql ?? '';
    first.exec('PRAGMA foreign_keys = OFF; DROP TABLE titles;');
    first.exec(sql.replace("'anilist', 'manual')", "'anilist')"));
    first
      .query(
        "INSERT INTO titles (id, source, source_id, media_type, title, created_at, genres) VALUES ('t1', 'tmdb', '42', 'movie', 'Duna', '2026-01-01', '[\"Ficção\"]')",
      )
      .run();
    first.query("INSERT INTO library_entries (id, title_id, watch_status, added_at, updated_at) VALUES ('e1', 't1', 'want', 'a', 'a')").run();
    expect(() => insertManual(first)).toThrow();
    first.close();

    const db = openDb(path);
    insertManual(db);
    expect(db.query('SELECT genres FROM titles WHERE id = ?').get('t1')).toEqual({ genres: '["Ficção"]' });
    expect(db.query('PRAGMA foreign_key_check').all()).toEqual([]);
    expect(db.query("SELECT COUNT(*) AS n FROM sqlite_master WHERE name = 'idx_titles_movie_release'").get()).toEqual({ n: 1 });
    db.close();
    // Rodar de novo não refaz nada.
    expect(() => openDb(path).close()).not.toThrow();
  });
});
