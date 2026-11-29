import { describe, expect, test } from 'bun:test';
import { openDb } from '../../src/server/db/database.ts';
import { exportBackup, importBackup } from '../../src/server/repo/backup.ts';

describe('importBackup', () => {
  test('restaura quando o mesmo (source, source_id) existe com outro UUID', () => {
    const db = openDb(':memory:');
    db.query("INSERT INTO titles (id, source, source_id, media_type, title, created_at) VALUES ('backup-id','tmdb','1','movie','Matrix','2026-01-01')").run();
    const backup = exportBackup(db);

    // Simula reinstalação + título aberto de novo: mesmo par lógico, UUID atual diferente.
    db.query("DELETE FROM titles").run();
    db.query("INSERT INTO titles (id, source, source_id, media_type, title, created_at) VALUES ('current-id','tmdb','1','movie','Matrix','2026-01-01')").run();

    expect(() => importBackup(db, backup)).not.toThrow();
    const titles = db.query<{ id: string; title: string }, []>('SELECT id, title FROM titles').all();
    expect(titles).toEqual([{ id: 'backup-id', title: 'Matrix' }]);
    db.close();
  });
});
