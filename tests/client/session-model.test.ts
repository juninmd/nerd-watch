import { describe, expect, test } from 'bun:test';
import type { SessionOptionDto } from '../../src/client/api/recommendations.ts';
import {
  episodeCode,
  filterSessionOptions,
  fitsSession,
  formatSessionMinutes,
  missingRuntimeCount,
  parseSessionMinutes,
  rankSessionOptions,
  sessionGenres,
  sessionPickMeta,
} from '../../src/client/session/session-model.ts';

const movie = (title: string, runtimeMinutes: number | null, voteAverage: number | null = null, genres: string[] = ['Drama']): SessionOptionDto => ({
  kind: 'movie',
  titleId: `movie:${title}`,
  source: 'tmdb',
  sourceId: title,
  mediaType: 'movie',
  title,
  posterUrl: null,
  releaseDate: null,
  voteAverage,
  overview: null,
  genres,
  runtimeMinutes,
  episode: null,
});

const episode = (title: string, runtimeMinutes: number | null, seasonNumber = 1, episodeNumber = 1): SessionOptionDto => ({
  kind: 'episode',
  titleId: `tv:${title}`,
  source: 'tmdb',
  sourceId: title,
  mediaType: 'tv',
  title,
  posterUrl: null,
  releaseDate: null,
  voteAverage: null,
  overview: null,
  genres: ['Drama'],
  runtimeMinutes,
  episode: { seasonNumber, episodeNumber, name: 'Piloto' },
});

describe('parseSessionMinutes e formatSessionMinutes', () => {
  test('aceita só os atalhos conhecidos; o resto cai em 120', () => {
    expect(parseSessionMinutes('90')).toBe(90);
    expect(parseSessionMinutes('240')).toBe(240);
    expect(parseSessionMinutes('17')).toBe(120);
    expect(parseSessionMinutes('abc')).toBe(120);
    expect(parseSessionMinutes(null)).toBe(120);
  });

  test('formata minutos em pt-BR compacto', () => {
    expect(formatSessionMinutes(45)).toBe('45 min');
    expect(formatSessionMinutes(60)).toBe('1h');
    expect(formatSessionMinutes(128)).toBe('2h08');
    expect(formatSessionMinutes(0)).toBe('0 min');
  });
});

describe('filtros e encaixe', () => {
  const items = [movie('Curto', 45), movie('Limite', 120), movie('Longo', 121), movie('Sem duração', null), episode('Série', 50)];

  test('só entra quem tem duração conhecida e cabe no tempo; duração igual ao limite entra', () => {
    expect(fitsSession(items[1] as SessionOptionDto, 120)).toBe(true);
    expect(fitsSession(items[2] as SessionOptionDto, 120)).toBe(false);
    expect(fitsSession(items[3] as SessionOptionDto, 120)).toBe(false);
    expect(fitsSession(movie('Zero', 0), 120)).toBe(false);
    const names = filterSessionOptions(items, { minutes: 120, kind: 'all', genre: '' }).map((i) => i.title);
    expect(names).toEqual(['Curto', 'Limite', 'Série']);
  });

  test('tipo e gênero filtram antes do tempo; gênero errado fica de fora', () => {
    expect(filterSessionOptions(items, { minutes: 120, kind: 'movie', genre: '' }).map((i) => i.title)).toEqual(['Curto', 'Limite']);
    expect(filterSessionOptions(items, { minutes: 120, kind: 'episode', genre: '' }).map((i) => i.title)).toEqual(['Série']);
    expect(filterSessionOptions(items, { minutes: 120, kind: 'all', genre: 'Comédia' })).toEqual([]);
  });

  test('conta quem ficou de fora só por falta de duração, respeitando tipo e gênero', () => {
    const mixed = [...items, movie('Sem duração comédia', null, null, ['Comédia'])];
    expect(missingRuntimeCount(items, { kind: 'all', genre: '' })).toBe(1);
    expect(missingRuntimeCount(items, { kind: 'episode', genre: '' })).toBe(0);
    expect(missingRuntimeCount(mixed, { kind: 'all', genre: 'Comédia' })).toBe(1);
  });

  test('gêneros disponíveis sem repetição e em ordem alfabética', () => {
    const list = [movie('A', 100, null, ['Suspense', 'Drama']), movie('B', 100, null, ['Comédia', 'Drama']), episode('C', 40)];
    expect(sessionGenres(list)).toEqual(['Comédia', 'Drama', 'Suspense']);
  });
});

describe('rankSessionOptions', () => {
  const items = [
    movie('Sobra muito', 60, 9),
    movie('Enche', 115, 7),
    movie('No limite', 120, 6),
    movie('Empate nota baixa', 100, 7),
    movie('Empate nota alta', 100, 9),
  ];

  test('ordena pelo menor tempo sobrando, empata por nota e depois nome', () => {
    const picks = rankSessionOptions(items, { minutes: 120, kind: 'all', genre: '' });
    expect(picks.map((p) => p.item.title)).toEqual(['No limite', 'Enche', 'Empate nota alta', 'Empate nota baixa', 'Sobra muito']);
    expect(picks[0]).toMatchObject({ runtimeMinutes: 120, leftoverMinutes: 0, fillPercent: 100 });
    expect(picks[1]?.fillPercent).toBe(96);
  });

  test('limit corta depois de ordenar; zero não devolve nada', () => {
    expect(rankSessionOptions(items, { minutes: 120, kind: 'all', genre: '' }, 2).map((p) => p.item.title)).toEqual([
      'No limite',
      'Enche',
    ]);
    expect(rankSessionOptions(items, { minutes: 120, kind: 'all', genre: '' }, 0)).toEqual([]);
  });

  test('desempate alfabético quando duração e nota são iguais', () => {
    const same = [movie('Zeta', 100, 8), movie('Alfa', 100, 8)];
    expect(rankSessionOptions(same, { minutes: 120, kind: 'all', genre: '' }).map((p) => p.item.title)).toEqual(['Alfa', 'Zeta']);
  });

  test('metadados do cartão: filme, episódio, no limite e sobra', () => {
    const picks = rankSessionOptions([movie('Filme', 115), episode('Série', 120, 2, 5)], {
      minutes: 120,
      kind: 'all',
      genre: '',
    });
    const byTitle = Object.fromEntries(picks.map((p) => [p.item.title, sessionPickMeta(p)]));
    expect(byTitle.Filme).toBe('Filme · 1h55 · sobra 5 min');
    expect(byTitle.Série).toBe('T2 E5 · 2h · no limite');
    expect(episodeCode({ seasonNumber: 2, episodeNumber: 5, name: 'X' })).toBe('T2 E5');
  });

  test('tempo menor que tudo devolve lista vazia, não candidato fora do tempo', () => {
    expect(rankSessionOptions(items, { minutes: 30, kind: 'all', genre: '' })).toEqual([]);
  });
});
