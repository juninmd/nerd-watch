import { describe, expect, test } from 'bun:test';
import type { LibraryItemDto } from '../../src/client/api/index.ts';
import { HERO_MAX, heroHue, heroInitials, heroMeta, heroSlides, nextSlide, progressLabel, upNextIndex } from '../../src/client/home/home-hero.ts';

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
    expect(heroMeta(item(), { season: 2, episode: 8 })).toBe('Continuar · T2 · Ep 8');
    expect(progressLabel(item(), { season: 3, episode: 1 })).toBe('T3 · Ep 1');
  });

  test('sem o próximo episódio, diz onde parou em vez de fingir que é o próximo', () => {
    expect(heroMeta(item())).toBe('Continuar · parou em T2 · Ep 7');
    expect(progressLabel(item())).toBe('parou em T2 · Ep 7');
    expect(progressLabel(item({ currentSeason: null, currentEpisode: null }))).toBeUndefined();
  });

  test('sem episódio marcado, o tipo', () => {
    expect(heroMeta(item({ currentSeason: null, currentEpisode: null }))).toBe('Continuar · Série');
    expect(heroMeta(item({ currentSeason: null, currentEpisode: null }, { mediaType: 'movie' }))).toBe('Continuar · Filme');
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
    expect(slides[0]?.meta).toBe('Continuar · T2 · Ep 8');
    // O botão "Continuar" usa esse episódio para ir direto ao player em vez de abrir a ficha.
    expect(slides[0]?.next).toEqual({ season: 2, episode: 8 });
  });

  test('matiz do fundo sem arte é estável e sempre válida', () => {
    expect(heroHue('Maré Alta')).toBe(heroHue('Maré Alta'));
    expect(heroHue('Maré Alta')).not.toBe(heroHue('Horizonte Vermelho'));
    for (const title of ['', 'A', 'Nome longuíssimo com acentuação e números 42']) {
      const hue = heroHue(title);
      expect(hue).toBeGreaterThanOrEqual(0);
      expect(hue).toBeLessThan(360);
    }
  });

  test('brasão do destaque usa as iniciais das duas primeiras palavras', () => {
    expect(heroInitials('Maré Alta')).toBe('MA');
    expect(heroInitials('  o último   farol ')).toBe('OÚ');
    expect(heroInitials('')).toBe('');
  });

  test('gira no máximo HERO_MAX títulos e dá a volta', () => {
    const many = Array.from({ length: 9 }, (_, i) => item({ titleId: String(i) }));
    expect(heroSlides(many)).toHaveLength(HERO_MAX);
    expect(nextSlide(4, 5)).toBe(0);
    expect(nextSlide(0, 5, -1)).toBe(4);
    expect(nextSlide(0, 0)).toBe(0);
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
