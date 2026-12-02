import { describe, expect, test } from 'bun:test';
import type { SavedViewDto } from '../../src/client/api/saved-views.ts';
import { describeQuery, smartLists } from '../../src/client/lists/smart-lists.ts';

const view = (id: string, name: string, query: Partial<SavedViewDto['query']>): SavedViewDto => ({ id, name, createdAt: '', updatedAt: '', query: { status: 'all', source: 'all', layout: 'grid', sort: 'recent', ...query } });

describe('describeQuery', () => {
  test('diz a regra em palavras e omite a origem "todas"', () => {
    expect(describeQuery({ status: 'watching', source: 'all', layout: 'grid', sort: 'rating' })).toBe('Assistindo · melhor nota');
    expect(describeQuery({ status: 'all', source: 'anilist', layout: 'list', sort: 'title' })).toBe('Qualquer status · AniList · por nome');
  });
});

describe('smartLists', () => {
  const counts = [{ id: '1', count: 2, covers: ['p/a', 'p/b'] }];
  test('junta a regra em palavras com a contagem e as capas do servidor', () => {
    const [l] = smartLists([view('1', 'Em andamento', { status: 'watching', sort: 'rating' })], counts);
    expect(l).toEqual({ id: '1', name: 'Em andamento', rule: 'Assistindo · melhor nota', count: 2, covers: ['p/a', 'p/b'] });
  });
  test('visão sem contagem vale 0 e sem visões a lista é vazia', () => {
    expect(smartLists([view('2', 'Nova', {})], counts)[0]).toMatchObject({ count: 0, covers: [] });
    expect(smartLists([], counts)).toEqual([]);
  });
});
