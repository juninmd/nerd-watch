import { describe, expect, test } from 'bun:test';
import { libraryItemPath } from '../../src/client/ui/title-link.ts';

describe('libraryItemPath', () => {
  test('título do Telegram vai para a página do canal', () => {
    expect(
      libraryItemPath({ titleId: 'abc', title: { source: 'telegram', mediaType: 'tv', sourceId: 'abc' } }),
    ).toBe('/telegram/abc');
  });

  test('demais fontes usam a rota canônica de título', () => {
    expect(
      libraryItemPath({ titleId: 'x', title: { source: 'tmdb', mediaType: 'movie', sourceId: '42' } }),
    ).toBe('/title/tmdb/movie/42');
  });
});
