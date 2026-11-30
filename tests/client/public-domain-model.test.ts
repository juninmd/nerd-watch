import { describe, expect, test } from 'bun:test';
import { interleaveShelf } from '../../src/client/catalog/public-domain-model.ts';

describe('interleaveShelf', () => {
  test('alterna as duas fontes para nenhuma dominar as primeiras posições', () => {
    expect(interleaveShelf(['a1', 'a2', 'a3'], ['c1', 'c2'])).toEqual(['a1', 'c1', 'a2', 'c2', 'a3']);
    expect(interleaveShelf(['a1'], ['c1', 'c2', 'c3'])).toEqual(['a1', 'c1', 'c2', 'c3']);
  });

  test('fonte vazia (fora do ar) devolve a outra intacta', () => {
    expect(interleaveShelf([], ['c1', 'c2'])).toEqual(['c1', 'c2']);
    expect(interleaveShelf(['a1'], [])).toEqual(['a1']);
    expect(interleaveShelf([], [])).toEqual([]);
  });
});
