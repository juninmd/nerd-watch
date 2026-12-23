import { describe, expect, test } from 'bun:test';
import {
  countByStatus,
  EMPTY_LIBRARY_STATE,
  filterByName,
  filterByQuery,
  filterBySource,
  filterByStatus,
  filterByTag,
  libraryPath,
  readLibraryState,
  tagCounts,
} from '../../src/client/library/library-filter.ts';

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

describe('filterByQuery', () => {
  const items = [
    { titleId: 'a', title: { title: 'Pokémon' } },
    { titleId: 'b', title: { title: 'O Último Farol' } },
  ];

  test('sem resposta do servidor, fica só o filtro por nome', () => {
    expect(filterByQuery(items, 'poke', null).map((i) => i.titleId)).toEqual(['a']);
  });

  test('soma o que o servidor achou (gênero, sinopse) ao que bate pelo nome, na ordem da lista', () => {
    expect(filterByQuery(items, 'poke', new Set(['b'])).map((i) => i.titleId)).toEqual(['a', 'b']);
    expect(filterByQuery(items, 'misterio', new Set(['b'])).map((i) => i.titleId)).toEqual(['b']);
  });

  test('busca vazia devolve tudo', () => {
    expect(filterByQuery(items, ' ', new Set())).toBe(items);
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

describe('filtros no endereço', () => {
  const read = (path: string) => readLibraryState(new URLSearchParams(path.split('?')[1]));

  test('recarregar a página devolve a mesma vista: ida e volta preserva todos os filtros', () => {
    const state = { status: 'watching', source: 'tvmaze', sort: 'rating', name: 'pokémon & cia', tag: 'ver com a família' } as const;
    expect(read(libraryPath(state))).toEqual(state);
  });

  test('sem filtro o endereço continua limpo', () => {
    expect(libraryPath(EMPTY_LIBRARY_STATE)).toBe('/library');
    expect(read('/library')).toEqual(EMPTY_LIBRARY_STATE);
    expect(libraryPath({ ...EMPTY_LIBRARY_STATE, name: '   ' })).toBe('/library');
  });

  test('valor inventado no link cai no padrão em vez de esconder a biblioteca inteira', () => {
    expect(read('/library?status=xyz&source=netflix&sort=__proto__')).toEqual(EMPTY_LIBRARY_STATE);
  });
});
