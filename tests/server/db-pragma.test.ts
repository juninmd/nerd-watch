import { afterEach, describe, expect, test } from 'bun:test';
import { closeDb, openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { withTempDb } from '../helpers/temp-db.ts';

afterEach(() => resetDbForTests());

describe('openDb: concorrência e fechamento', () => {
  test('espera um escritor concorrente em vez de falhar na hora e fecha após escrever', () => {
    withTempDb('nw-pragma-', (path) => {
      const db = openDb(path);
      expect(db.query('PRAGMA busy_timeout').get()).toEqual({ timeout: 5000 });
      expect(db.query('PRAGMA synchronous').get()).toEqual({ synchronous: 1 });
      expect(db.query('PRAGMA journal_mode').get()).toEqual({ journal_mode: 'wal' });

      db.query("INSERT INTO titles (id, source, source_id, media_type, title, created_at) VALUES ('t1','tmdb','1','movie','Matrix','2026-01-01')").run();
      resetDbForTests(db);
      expect(() => closeDb()).not.toThrow();
    });
  });
});
