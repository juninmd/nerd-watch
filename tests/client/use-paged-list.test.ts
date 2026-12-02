import { describe, expect, test } from 'bun:test';
import { hasMore, mergePage } from '../../src/client/library/use-paged-list.ts';

describe('mergePage', () => {
  test('acrescenta a próxima página sem perder a que já estava na tela', () => {
    const first = mergePage<number>('loading', { items: [1, 2], total: 5 }, 0);
    const second = mergePage(first, { items: [3, 4], total: 5 }, 2);
    expect(second).toEqual({ items: [1, 2, 3, 4], total: 5 });
  });

  test('offset 0 recomeça do zero, por exemplo ao recarregar depois de erro', () => {
    const errored = mergePage<number>('error', { items: [9], total: 1 }, 0);
    expect(errored).toEqual({ items: [9], total: 1 });
    expect(mergePage(errored, { items: [7], total: 1 }, 0)).toEqual({ items: [7], total: 1 });
  });

  test('lista vazia do servidor continua vazia e não vira "carregar mais"', () => {
    const empty = mergePage<number>('loading', { items: [], total: 0 }, 0);
    expect(empty).toEqual({ items: [], total: 0 });
    expect(hasMore(empty)).toBe(false);
  });
});

describe('hasMore', () => {
  test('só é verdadeiro enquanto faltam itens e a primeira página não chegou', () => {
    expect(hasMore<number>('loading')).toBe(false);
    expect(hasMore<number>('error')).toBe(false);
    expect(hasMore({ items: [1, 2], total: 3 })).toBe(true);
    expect(hasMore({ items: [1, 2, 3], total: 3 })).toBe(false);
  });
});
