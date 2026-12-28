import { describe, expect, test } from 'bun:test';
import type { LibraryItemDto } from '../../src/client/api/index.ts';
import { HERO_MAX, heroSlides, progressLabel, upNextIndex } from '../../src/client/home/home-hero.ts';

const item = (over: Partial<LibraryItemDto> = {}, title: Partial<LibraryItemDto['title']> = {}): LibraryItemDto => ({
  id: 'l1',
  titleId: 't1',
  watchStatus: 'watching',
  rating: null,
  notes: null,
  currentSeason: 2,
  currentEpisode: 7,
  rewatchCount: 0,
  addedAt: '',
  updatedAt: '',
  title: { id: 't1', sourceId: '1', source: 'tmdb', mediaType: 'tv', title: 'Neon Atlas', posterUrl: null, releaseDate: null, voteAverage: null, ...title },
  ...over,
});

describe('destaque Continuar', () => {
  test('mostra o próximo episódio, como o botão Continuar da ficha', () => {
    expect(progressLabel(item(), { season: 3, episode: 1 })).toBe('T3 · Ep 1');
  });

  test('sem o próximo episódio, diz onde parou em vez de fingir que é o próximo', () => {
    expect(progressLabel(item())).toBe('parou em T2 · Ep 7');
    expect(progressLabel(item({ currentSeason: null, currentEpisode: null }))).toBeUndefined();
  });

  test('especial aparece pelo nome, não como temporada 0', () => {
    expect(progressLabel(item({ currentSeason: 0, currentEpisode: 1 }))).toBe('parou no Especial 1');
  });

  test('sem título em andamento não há destaque', () => {
    expect(heroSlides([])).toEqual([]);
  });

  test('episódio novo sobe para o primeiro slide; o resto segue a ordem de atividade', () => {
    const list = [item({ titleId: 'a' }), item({ titleId: 'b' }), item({ titleId: 'c' })];
    const slides = heroSlides(list, new Map([['c', 2]]));
    expect(slides.map((s) => s.item.titleId)).toEqual(['c', 'a', 'b']);
    expect(slides[0]?.highlight).toBe('2 episódios novos');
    expect(slides[1]?.highlight).toBeUndefined();
  });

  test('o slide usa o próximo episódio da fila quando existe', () => {
    const slides = heroSlides([item({ titleId: 'a' })], new Map(), new Map([['a', { season: 2, episode: 8 }]]));
    // O botão "Continuar" usa esse episódio para ir direto ao player em vez de abrir a ficha.
    expect(slides[0]?.next).toEqual({ season: 2, episode: 8 });
  });

  test('oferece no máximo HERO_MAX títulos', () => {
    const many = Array.from({ length: 9 }, (_, i) => item({ titleId: String(i) }));
    expect(heroSlides(many)).toHaveLength(HERO_MAX);
  });
});

describe('upNextIndex', () => {
  test('indexa novos episódios e o próximo episódio por título', () => {
    const { fresh, next } = upNextIndex([{ titleId: 'a', newEpisodes: 2, seasonNumber: 3, episodeNumber: 5 }]);
    expect(fresh.get('a')).toBe(2);
    expect(next.get('a')).toEqual({ season: 3, episode: 5 });
    expect(upNextIndex([]).fresh.size).toBe(0);
  });
});
