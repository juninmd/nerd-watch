import { beforeEach, describe, expect, test } from 'bun:test';
import type { Database } from 'bun:sqlite';
import { getDb, openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { upsertLibraryEntry } from '../../src/server/repo/library.ts';
import { upsertTitle } from '../../src/server/repo/titles.ts';
import { libraryTmdbKeys, pickSeeds, rankForYou, type Seed } from '../../src/server/recommendations/for-you.ts';

let db: Database;
beforeEach(async () => {
  resetDbForTests(openDb(':memory:'));
  db = await getDb();
});

const add = (id: string, name: string, status: 'want' | 'watched', rating: number | null, type: 'movie' | 'tv' = 'movie') => {
  const t = upsertTitle(db, { source: 'tmdb', sourceId: id, mediaType: type, title: name, overview: null, posterPath: null, backdropPath: null, releaseDate: null, voteAverage: null });
  upsertLibraryEntry(db, t.id, { watchStatus: status, rating });
};

describe('sementes', () => {
  test('nota alta e "assisti" sem nota entram; nota baixa e "quero ver" ficam de fora, melhores primeiro', () => {
    add('1', 'Nota 9', 'watched', 9);
    add('2', 'Nota 3', 'watched', 3);
    add('3', 'Sem nota', 'watched', null);
    add('4', 'Quero', 'want', 10);
    expect(pickSeeds(db).map((s) => s.title)).toEqual(['Nota 9', 'Sem nota']);
  });
});

describe('ranking', () => {
  const seed = (title: string, weight: number, mediaType: 'movie' | 'tv' = 'movie'): Seed => ({ tmdbId: 1, mediaType, title, weight });
  const rec = (id: number, title: string) => ({ id, title, poster_path: null, vote_average: 7, release_date: '2020-05-01' });

  test('título recomendado por duas sementes sobe e tira o que já está na biblioteca', () => {
    const out = rankForYou(
      [
        { seed: seed('A', 10), results: [rec(1, 'Solo'), rec(2, 'Comum'), rec(9, 'Já tenho')] },
        { seed: seed('B', 8), results: [rec(2, 'Comum')] },
      ],
      new Set(['movie:9']),
    );
    expect(out.map((i) => i.title)).toEqual(['Comum', 'Solo']);
    expect(out[0]?.because).toBe('B');
    expect(out[0]?.year).toBe('2020');
  });

  test('o mesmo id em filme e série não colide', () => {
    const out = rankForYou([{ seed: seed('A', 10), results: [rec(5, 'F')] }, { seed: seed('B', 10, 'tv'), results: [rec(5, 'S')] }], new Set());
    expect(out).toHaveLength(2);
  });

  test('chaves da biblioteca separam tipo e id', () => {
    add('7', 'X', 'want', null, 'tv');
    expect(libraryTmdbKeys(db).has('tv:7')).toBe(true);
    expect(libraryTmdbKeys(db).has('movie:7')).toBe(false);
  });
});
