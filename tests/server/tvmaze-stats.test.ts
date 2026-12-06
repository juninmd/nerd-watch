import { beforeEach, describe, expect, test } from 'bun:test';
import { openDb } from '../../src/server/db/database.ts';
import { backfillTvmazeStats, enrichTvmazeStats } from '../../src/server/metadata/tvmaze-stats.ts';
import { upsertLibraryEntry } from '../../src/server/repo/library.ts';
import { upsertTitle } from '../../src/server/repo/titles.ts';
import type { Database } from 'bun:sqlite';

let db: Database;
beforeEach(() => {
  db = openDb(':memory:');
});

const add = (source: 'tvmaze' | 'tmdb', sourceId: string, inLibrary = true) => {
  const t = upsertTitle(db, { source, sourceId, mediaType: 'tv', title: `T${sourceId}` });
  if (inLibrary) upsertLibraryEntry(db, t.id, { watchStatus: 'watching' });
  return t;
};
const stats = (id: string) => db.query<{ genres: string | null; runtime_minutes: number | null }, [string]>('SELECT genres, runtime_minutes FROM titles WHERE id = ?').get(id);

describe('enrichTvmazeStats', () => {
  test('grava gêneros e duração para o Stats funcionar sem TMDB', async () => {
    const t = add('tvmaze', '169');
    expect(await enrichTvmazeStats(db, t, async () => ({ genres: ['Drama'], runtimeMinutes: 60 }))).toBe(true);
    expect(stats(t.id)).toEqual({ genres: '["Drama"]', runtime_minutes: 60 });
  });

  test('falha da TVmaze não lança e não altera o título', async () => {
    const t = add('tvmaze', '1');
    expect(await enrichTvmazeStats(db, t, async () => Promise.reject(new Error('503')))).toBe(false);
    expect(stats(t.id)).toEqual({ genres: null, runtime_minutes: null });
  });

  test('ignora outras fontes e ids inválidos', async () => {
    const fetchStats = async () => ({ genres: ['X'], runtimeMinutes: 1 });
    expect(await enrichTvmazeStats(db, add('tmdb', '5'), fetchStats)).toBe(false);
    expect(await enrichTvmazeStats(db, { id: 'x', source: 'tvmaze', source_id: 'abc' }, fetchStats)).toBe(false);
  });
});

describe('backfillTvmazeStats', () => {
  test('preenche só TVmaze da biblioteca sem gêneros e não repete quem já tem', async () => {
    const a = add('tvmaze', '10');
    const orphan = add('tvmaze', '11', false);
    const done = add('tvmaze', '12');
    db.query("UPDATE titles SET genres = '[]' WHERE id = ?").run(done.id);
    const calls: number[] = [];
    const fetchStats = async (id: number) => {
      calls.push(id);
      return { genres: ['Comédia'], runtimeMinutes: 30 };
    };
    expect(await backfillTvmazeStats(db, 100, fetchStats)).toBe(1);
    expect(calls).toEqual([10]);
    expect(stats(a.id)?.genres).toBe('["Comédia"]');
    expect(stats(orphan.id)?.genres).toBeNull();
    expect(await backfillTvmazeStats(db, 100, fetchStats)).toBe(0);
  });
});
