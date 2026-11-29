import { describe, expect, test } from 'bun:test';
import type { DiaryEntryDto } from '../../src/client/api/library.ts';
import { groupByMonth, ratingLabel } from '../../src/client/diary/diary-model.ts';

const entry = (id: string, at: string): DiaryEntryDto => ({ id, at, rating: null, title: { id, title: id, source: 'tmdb', sourceId: id, mediaType: 'movie', posterUrl: null } });

describe('diário', () => {
  test('agrupa por mês mantendo a ordem e começa o nome com maiúscula', () => {
    const groups = groupByMonth([entry('a', '2026-03-20T12:00:00'), entry('b', '2026-03-02T12:00:00'), entry('c', '2026-02-10T12:00:00')]);
    expect(groups.map((g) => g.entries.map((e) => e.id))).toEqual([['a', 'b'], ['c']]);
    expect(groups[0]?.label).toMatch(/^Março/);
  });

  test('nota ausente não vira zero', () => {
    expect(ratingLabel(null)).toBe('sem nota');
    expect(ratingLabel(0)).toBe('nota 0/10');
  });
});
