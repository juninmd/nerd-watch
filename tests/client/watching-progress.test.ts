import { describe, expect, test } from 'bun:test';
import type { LibraryItemDto } from '../../src/client/api/index.ts';
import { resumeRoutes, watchingFraction } from '../../src/client/home/watching-progress.ts';

const item = (over: Partial<LibraryItemDto['title']> = {}, cur: [number | null, number | null] = [1, 8]): LibraryItemDto =>
  ({ currentSeason: cur[0], currentEpisode: cur[1], title: { source: 'tmdb', sourceId: '101', ...over } }) as LibraryItemDto;

const entry = (route: string, resumeAt: number, duration: number | null) => ({ meta: { route }, position: { duration }, resumeAt });

describe('resumeRoutes', () => {
  test('com fila, só o próximo episódio conta: a barra tem de bater com o rótulo do cartão', () => {
    expect(resumeRoutes(item(), { season: 1, episode: 9 })).toEqual(['/play/tmdb/101/1/9']);
  });
  test('sem fila, vale o último episódio em que parou', () => {
    expect(resumeRoutes(item())).toEqual(['/play/tmdb/101/1/8']);
    expect(resumeRoutes(item({}, [null, null]))).toEqual([]);
  });
  test('fonte sem reprodução por episódio ou id não numérico não gera rota', () => {
    expect(resumeRoutes(item({ source: 'telegram' }))).toEqual([]);
    expect(resumeRoutes(item({ sourceId: 'demo-x' }))).toEqual([]);
  });
});

describe('watchingFraction', () => {
  test('usa a posição salva do episódio da rota', () => {
    expect(watchingFraction([entry('/play/tmdb/101/1/8', 600, 2400)], ['/play/tmdb/101/1/8'])).toBe(0.25);
  });
  test('sem duração conhecida não inventa barra', () => {
    expect(watchingFraction([entry('/play/tmdb/101/1/8', 600, null)], ['/play/tmdb/101/1/8'])).toBeUndefined();
  });
  test('posição de outro episódio ou lista vazia dá nada', () => {
    expect(watchingFraction([entry('/play/tmdb/101/1/2', 600, 2400)], ['/play/tmdb/101/1/8'])).toBeUndefined();
    expect(watchingFraction([], ['/play/tmdb/101/1/8'])).toBeUndefined();
  });
  test('limita a fração a 1', () => {
    expect(watchingFraction([entry('/r', 5000, 2400)], ['/r'])).toBe(1);
  });
});
