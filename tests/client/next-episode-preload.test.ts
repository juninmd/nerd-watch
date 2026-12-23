import { describe, expect, test } from 'bun:test';
import type { EpisodeView } from '../../src/client/catalog/episode-browser-model.ts';
import { PRELOAD_LEAD_S, preloadAt, preloadNextEpisode, type PreloadDeps } from '../../src/client/player/next-episode-preload.ts';

/**
 * Pré-carga do próximo episódio. O que importa: começar perto do fim (nem cedo demais, que gasta pedido à
 * toa, nem tarde, que não sobra tempo para o addon responder) e pedir exatamente a consulta que a próxima
 * tela vai fazer, senão o cache do servidor não serve.
 */

describe('preloadAt', () => {
  test('sem créditos: PRELOAD_LEAD_S antes do fim', () => {
    expect(preloadAt(1500, null)).toBe(1500 - PRELOAD_LEAD_S);
  });

  test('com créditos conhecidos: antes dos créditos, que é quando a contagem começa', () => {
    expect(preloadAt(1500, 1400)).toBe(1400 - PRELOAD_LEAD_S);
  });

  test('vídeo curto: nunca antes da metade', () => {
    expect(preloadAt(60, null)).toBe(30);
    expect(preloadAt(60, 40)).toBe(30);
  });

  test('créditos fora do vídeo (0, depois do fim) contam como sem créditos', () => {
    expect(preloadAt(1500, 0)).toBe(1500 - PRELOAD_LEAD_S);
    expect(preloadAt(1500, 1600)).toBe(1500 - PRELOAD_LEAD_S);
  });

  test('duração desconhecida (NaN, Infinity de ao vivo, 0) não pré-carrega', () => {
    expect(preloadAt(Number.NaN, null)).toBeNull();
    expect(preloadAt(Number.POSITIVE_INFINITY, null)).toBeNull();
    expect(preloadAt(0, null)).toBeNull();
  });

  test('lead + maior contagem (15 s) cabe no cache padrão de addon do servidor (60 s)', () => {
    expect(PRELOAD_LEAD_S + 15).toBeLessThanOrEqual(60);
  });
});

const ep = (season: number, number: number, extra: Partial<EpisodeView> = {}): EpisodeView => ({
  season,
  number,
  name: `E${number}`,
  airDate: null,
  runtime: 42,
  overview: null,
  stillUrl: null,
  rating: null,
  ...extra,
});

const recorder = () => {
  const calls: { streams: unknown[]; skip: unknown[]; image: string[] } = { streams: [], skip: [], image: [] };
  const deps: PreloadDeps = {
    streams: async (q) => {
      calls.streams.push(q);
      return { imdbId: null, addons: [] };
    },
    skipTimes: async (q) => {
      calls.skip.push(q);
      return [];
    },
    image: (url) => calls.image.push(url),
  };
  return { calls, deps };
};

describe('preloadNextEpisode', () => {
  const ctx = {
    seriesTitle: 'Maré Alta',
    episodes: async (n: number) => [ep(n, 1), ep(n, 2, { stillUrl: 'https://image.tmdb.org/t/p/w300/a.jpg' })],
    query: (e: EpisodeView) => ({ tmdbId: 77, mediaType: 'tv' as const, season: e.season, episode: e.number }),
  };

  test('pede as fontes e os trechos do próximo com a mesma consulta da tela, e a capa em alta', async () => {
    const { calls, deps } = recorder();
    expect(await preloadNextEpisode(ctx, { season: 2, episode: 2 }, deps)).toBe('ok');
    expect(calls.streams).toEqual([{ tmdbId: 77, mediaType: 'tv', season: 2, episode: 2 }]);
    expect(calls.skip).toEqual([
      { imdbId: undefined, tmdbId: 77, mediaType: 'tv', season: 2, episode: 2, title: 'Maré Alta', duration: 2520 },
    ]);
    expect(calls.image).toEqual(['https://image.tmdb.org/t/p/w1280/a.jpg']);
  });

  test('episódio que não existe na temporada não gera pedido', async () => {
    const { calls, deps } = recorder();
    expect(await preloadNextEpisode(ctx, { season: 2, episode: 9 }, deps)).toBe('missing');
    expect(calls.streams).toEqual([]);
  });

  test('sem id para addons (TVmaze sem IMDb): não consulta fontes nem trechos', async () => {
    const { calls, deps } = recorder();
    const noId = { ...ctx, query: () => ({ unavailable: 'sem IMDb' }) };
    expect(await preloadNextEpisode(noId, { season: 1, episode: 1 }, deps)).toBe('unavailable');
    expect(calls.streams).toEqual([]);
    expect(calls.skip).toEqual([]);
  });

  test('falha da temporada ou dos addons não sobe: a próxima tela refaz como antes', async () => {
    const { deps } = recorder();
    const broken = { ...ctx, episodes: async () => Promise.reject(new Error('offline')) };
    expect(await preloadNextEpisode(broken, { season: 1, episode: 2 }, deps)).toBe('missing');
    const failing: PreloadDeps = { ...deps, streams: async () => Promise.reject(new Error('502')) };
    expect(await preloadNextEpisode(ctx, { season: 1, episode: 2 }, failing)).toBe('ok');
  });
});
