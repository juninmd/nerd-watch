import { describe, expect, test } from 'bun:test';
import type { SessionOptionDto } from '../../src/client/api/recommendations.ts';
import type { TrendingTitleDto } from '../../src/client/api/trending.ts';
import { FEATURED_MAX, featuredItems } from '../../src/client/home/home-billboard-model.ts';
import { clockLabel } from '../../src/client/home/home-greeting.ts';
import { heroSlides } from '../../src/client/home/home-hero.ts';
import { shortFilms } from '../../src/client/home/short-films.ts';
import { interleave, trendingLabels, trendingPath, trendingToLibrary } from '../../src/client/home/trending-model.ts';
import type { LibraryItemDto } from '../../src/client/api/library.ts';

const hot = (n: number, over: Partial<TrendingTitleDto> = {}): TrendingTitleDto => ({
  mediaType: 'tv',
  title: `Série ${n}`,
  year: '2025',
  releaseDate: '2025-03-02',
  overview: 'Sinopse.',
  posterUrl: 'p.jpg',
  backdropUrl: 'b.jpg',
  rating: 8,
  ref: { source: 'tmdb', id: String(n) },
  logo: { source: 'tmdb', id: String(n) },
  stored: { posterPath: '/p.jpg', backdropPath: '/b.jpg' },
  inLibrary: false,
  ...over,
});
const mine = (n: number): LibraryItemDto => ({
  id: `l${n}`, titleId: `t${n}`, watchStatus: 'watching', rating: null, notes: null, currentSeason: 1, currentEpisode: 1, rewatchCount: 0, addedAt: '', updatedAt: '',
  title: { id: `t${n}`, sourceId: String(n), source: 'tvmaze', mediaType: 'tv', title: `Minha ${n}`, posterUrl: null, releaseDate: null, voteAverage: null },
});

describe('em alta no destaque', () => {
  test('o "continuar" abre a lista e o em alta completa, sem repetir o que a pessoa já tem', () => {
    const slides = heroSlides([1, 2, 3, 4, 5].map(mine));
    const items = featuredItems(slides, [], [hot(1, { inLibrary: true }), ...[2, 3, 4, 5, 6].map((n) => hot(n))], 'Em alta esta semana');
    expect(items).toHaveLength(FEATURED_MAX);
    expect(items.map((i) => i.title)).toEqual(['Minha 1', 'Minha 2', 'Minha 3', 'Série 2', 'Série 3', 'Série 4']);
    expect(items[3]?.kicker).toBe('Em alta esta semana');
  });

  test('sem em alta (fonte fora do ar), quem está em andamento fica com todos os lugares', () => {
    expect(featuredItems(heroSlides([1, 2, 3, 4, 5].map(mine)), [], [])).toHaveLength(5);
  });

  test('título sem arte larga não vai para o destaque', () => {
    expect(featuredItems([], [], [hot(1, { backdropUrl: null })])).toEqual([]);
  });

  test('sem ficha no app, o botão leva à busca e diz isso; e não oferece guardar o que não dá para guardar', () => {
    const film = hot(1, { mediaType: 'movie', title: 'Um & Dois', ref: null });
    expect(trendingPath(film)).toBe('/search?q=Um%20%26%20Dois');
    expect(trendingToLibrary(film)).toBeNull();
    expect(featuredItems([], [], [film])[0]?.play.label).toBe('Buscar fontes');
  });

  test('entra em "quero ver" com a data real de estreia: a Agenda usa essa data', () => {
    expect(trendingToLibrary(hot(7))).toMatchObject({ source: 'tmdb', sourceId: '7', watchStatus: 'want', releaseDate: '2025-03-02', posterPath: '/p.jpg' });
  });

  test('só promete "da semana" quando o ranking é semanal', () => {
    expect(trendingLabels('week').movies).toBe('Top 10 filmes da semana');
    expect(Object.values(trendingLabels('popular')).join()).not.toContain('semana');
  });

  test('séries e filmes se alternam mesmo com listas de tamanhos diferentes', () => {
    expect(interleave([hot(1), hot(2), hot(3)], [hot(9)]).map((t) => t.title)).toEqual(['Série 1', 'Série 9', 'Série 2', 'Série 3']);
  });
});

test('filmes curtos: até 1h30, só filme, sem duração desconhecida', () => {
  const opt = (title: string, runtimeMinutes: number | null, kind: 'movie' | 'episode' = 'movie') => ({ title, runtimeMinutes, kind, genres: [] }) as unknown as SessionOptionDto;
  expect(shortFilms([opt('ok', 90), opt('longo', 91), opt('?', null), opt('ep', 40, 'episode')]).map((f) => f.title)).toEqual(['ok']);
});

test('relógio em 24 horas com dois dígitos, inclusive na virada do dia', () => {
  expect(clockLabel(new Date(2026, 11, 25, 0, 5))).toBe('00:05');
  expect(clockLabel(new Date(2026, 11, 25, 23, 26))).toBe('23:26');
});
