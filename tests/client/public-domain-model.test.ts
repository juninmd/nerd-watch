import { describe, expect, test } from 'bun:test';
import { interleaveShelves } from '../../src/client/catalog/public-domain-model.ts';

describe('interleaveShelves', () => {
  test('alterna as fontes em rodadas para nenhuma dominar as primeiras posições', () => {
    expect(interleaveShelves(['a1', 'a2', 'a3'], ['c1', 'c2'])).toEqual(['a1', 'c1', 'a2', 'c2', 'a3']);
    expect(interleaveShelves(['a1'], ['c1', 'c2', 'c3'], ['n1'])).toEqual(['a1', 'c1', 'n1', 'c2', 'c3']);
  });

  test('fonte vazia (fora do ar) devolve as outras intactas', () => {
    expect(interleaveShelves([], ['c1', 'c2'], [])).toEqual(['c1', 'c2']);
    expect(interleaveShelves(['a1'], [])).toEqual(['a1']);
    expect(interleaveShelves()).toEqual([]);
  });
});
