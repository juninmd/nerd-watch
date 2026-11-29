import { describe, expect, test } from 'bun:test';
import { countByStatus, filterByName, filterBySource, filterByStatus, filterByTag, tagCounts } from '../../src/client/library/library-filter.ts';

const item = (watchStatus: 'want' | 'watching' | 'watched' | 'dropped', source: 'tmdb' | 'archive' | 'telegram') => ({ watchStatus, title: { source } });

const items = [item('want', 'tmdb'), item('watching', 'tmdb'), item('watching', 'telegram'), item('watched', 'archive')];

describe('countByStatus', () => {
  test('conta cada status e o total', () => {
    expect(countByStatus(items)).toEqual({ all: 4, want: 1, watching: 2, watched: 1, dropped: 0 });
  });

  test('lista vazia zera tudo', () => {
    expect(countByStatus([])).toEqual({ all: 0, want: 0, watching: 0, watched: 0, dropped: 0 });
  });
});

describe('filtros', () => {
  test('"all" não filtra', () => {
    expect(filterBySource(items, 'all')).toHaveLength(4);
    expect(filterByStatus(items, 'all')).toHaveLength(4);
  });

  test('origem e status se combinam e as contagens seguem a origem', () => {
    const tmdb = filterBySource(items, 'tmdb');
    expect(countByStatus(tmdb).all).toBe(2);
    expect(filterByStatus(tmdb, 'watching')).toEqual([item('watching', 'tmdb')]);
  });
});

describe('filterByName', () => {
  const items = [{ title: { title: 'Pokémon' } }, { title: { title: 'The King of Queens' } }];

  test('ignora acento e caixa; vazio devolve tudo', () => {
    expect(filterByName(items, 'POKEMON').map((i) => i.title.title)).toEqual(['Pokémon']);
    expect(filterByName(items, 'queens').map((i) => i.title.title)).toEqual(['The King of Queens']);
    expect(filterByName(items, '  ')).toBe(items);
    expect(filterByName(items, 'zzz')).toEqual([]);
  });
});

describe('tags na biblioteca', () => {
  const items = [{ tags: ['terror', 'anime'] }, { tags: ['terror'] }, {}];
  test('filtra pela tag e "todas" devolve tudo, inclusive sem tag', () => {
    expect(filterByTag(items, 'terror')).toHaveLength(2);
    expect(filterByTag(items, '')).toHaveLength(3);
  });
  test('conta da mais usada para a menos', () => {
    expect(tagCounts(items)).toEqual([
      { tag: 'terror', count: 2 },
      { tag: 'anime', count: 1 },
    ]);
  });
});
