import { describe, expect, test } from 'bun:test';
import { countByKind, filterByKind, kindOf, rankByMatch } from '../../src/client/catalog/search-filter.ts';

const r = (source: 'tmdb' | 'tvmaze' | 'anilist' | 'archive', mediaType: 'movie' | 'tv') => ({ source, mediaType });
const items = [r('tmdb', 'movie'), r('tmdb', 'tv'), r('tvmaze', 'tv'), r('anilist', 'tv'), r('archive', 'movie')];

describe('search-filter', () => {
  test('anime e acervo têm prioridade sobre o tipo de mídia', () => {
    expect(kindOf(r('anilist', 'tv'))).toBe('anime');
    expect(kindOf(r('archive', 'movie'))).toBe('archive');
  });

  test('cada resultado cai em um único filtro e a soma bate com o total', () => {
    const c = countByKind(items);
    expect(c).toEqual({ all: 5, movie: 1, tv: 2, anime: 1, archive: 1, addon: 0 });
    expect(c.movie + c.tv + c.anime + c.archive).toBe(c.all);
  });

  test('itens de addon entram no total e no filtro próprio, sem misturar com os títulos', () => {
    const c = countByKind(items, 3);
    expect(c.all).toBe(8);
    expect(c.addon).toBe(3);
    expect(filterByKind(items, 'addon')).toEqual([]);
  });

  test('"all" devolve tudo e um filtro vazio devolve lista vazia', () => {
    expect(filterByKind(items, 'all')).toHaveLength(5);
    expect(filterByKind([r('tmdb', 'movie')], 'anime')).toEqual([]);
  });
});

describe('ordem por correspondência', () => {
  const t = (title: string) => ({ title });
  test('quem tem as palavras da busca vem antes, sem embaralhar o resto', () => {
    const list = [t('Not Dead Yet'), t('Dune: Prophecy'), t('Hitler Youth'), t("Frank Herbert's Dune")];
    expect(rankByMatch(list, 'dune').map((x) => x.title)).toEqual(['Dune: Prophecy', "Frank Herbert's Dune", 'Not Dead Yet', 'Hitler Youth']);
  });

  test('ignora acento e caixa; busca vazia não mexe na ordem', () => {
    const list = [t('Outro'), t('Coração Valente')];
    expect(rankByMatch(list, 'CORACAO')[0]?.title).toBe('Coração Valente');
    expect(rankByMatch(list, '  ')).toBe(list);
  });
});
