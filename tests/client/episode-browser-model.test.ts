import { describe, expect, test } from 'bun:test';
import {
  episodeCode,
  episodeState,
  type EpisodeView,
  filterEpisodes,
  hidesSpoiler,
  progressFromMarker,
  seasonCompletionTarget,
  seasonLabel,
  seriesProgress,
} from '../../src/client/catalog/episode-browser-model.ts';

const ep = (number: number, over: Partial<EpisodeView> = {}): EpisodeView => ({
  season: 1,
  number,
  name: `Ep ${number}`,
  airDate: null,
  runtime: 30,
  overview: null,
  stillUrl: null,
  rating: null,
  ...over,
});

const ALL = [ep(1, { name: 'Pilot', rating: 7.3 }), ep(2, { name: 'Café da manhã', rating: 8.3 }), ep(3, { overview: 'Doug compra um carro', rating: 7.6 }), ep(4)];

describe('episode-browser-model', () => {
  test('busca ignora acento e caixa, e acha por número ou sinopse', () => {
    const f = { query: '', onlyUnseen: false, sort: 'number' as const };
    expect(filterEpisodes(ALL, { ...f, query: 'CAFE' }, null).map((e) => e.number)).toEqual([2]);
    expect(filterEpisodes(ALL, { ...f, query: '3' }, null).map((e) => e.number)).toEqual([3]);
    expect(filterEpisodes(ALL, { ...f, query: 'carro' }, null).map((e) => e.number)).toEqual([3]);
    expect(filterEpisodes(ALL, { ...f, query: '   ' }, null)).toHaveLength(4);
  });

  test('"só não vistos" mantém o episódio onde a pessoa parou', () => {
    const out = filterEpisodes(ALL, { query: '', onlyUnseen: true, sort: 'number' }, { season: 1, episode: 2 });
    // Ep 1 foi visto; o 2 é o marcador ("onde parou") e continua na lista para retomar.
    expect(out.map((e) => e.number)).toEqual([2, 3, 4]);
  });

  test('ordena por nota (sem nota por último) e por mais recentes sem mexer na lista original', () => {
    const before = ALL.map((e) => e.number);
    expect(filterEpisodes(ALL, { query: '', onlyUnseen: false, sort: 'rating' }, null).map((e) => e.number)).toEqual([2, 3, 1, 4]);
    expect(filterEpisodes(ALL, { query: '', onlyUnseen: false, sort: 'recent' }, null).map((e) => e.number)).toEqual([4, 3, 2, 1]);
    expect(ALL.map((e) => e.number)).toEqual(before);
  });

  test('estado do episódio segue o marcador da biblioteca', () => {
    const m = { season: 2, episode: 3 };
    expect(episodeState(m, { season: 2, number: 3 })).toBe('current');
    expect(episodeState(m, { season: 1, number: 20 })).toBe('watched');
    expect(episodeState(m, { season: 2, number: 4 })).toBe('unseen');
    expect(episodeState(null, { season: 1, number: 1 })).toBe('unseen');
  });

  test('progresso conta até o marcador e deixa especiais fora', () => {
    const seasons = [
      { number: 0, count: 5 },
      { number: 1, count: 25 },
      { number: 2, count: 25 },
    ];
    expect(progressFromMarker(seasons, null)).toEqual({ watched: 0, total: 50 });
    expect(progressFromMarker(seasons, { season: 2, episode: 4 })).toEqual({ watched: 29, total: 50 });
    // Marcador além do fim da temporada não passa do total dela.
    expect(progressFromMarker(seasons, { season: 2, episode: 99 })).toEqual({ watched: 50, total: 50 });
  });

  test('código do episódio com dois dígitos', () => {
    expect(episodeCode({ season: 3, number: 7 })).toBe('T3 · E07');
  });
});

describe('anti-spoiler', () => {
  const m = { season: 1, episode: 3 };

  test('esconde só o que ainda não foi visto, e só em série com marcador', () => {
    expect(hidesSpoiler('unseen', m, false)).toBe(true);
    expect(hidesSpoiler('watched', m, false)).toBe(false);
    expect(hidesSpoiler('current', m, false)).toBe(false);
    expect(hidesSpoiler('unseen', null, false)).toBe(false);
  });

  test('"mostrar tudo" desliga o anti-spoiler', () => {
    expect(hidesSpoiler('unseen', m, true)).toBe(false);
  });
});

describe('marcar temporada como vista', () => {
  test('aponta para o último episódio carregado mesmo fora de ordem, sem alterar a lista', () => {
    const out = [ep(3), ep(1), ep(4), ep(2)];
    expect(seasonCompletionTarget(out, { season: 1, episode: 2 })?.number).toBe(4);
    expect(out.map((e) => e.number)).toEqual([3, 1, 4, 2]);
  });

  test('sem marcador ou com marcador anterior: marca a temporada inteira', () => {
    expect(seasonCompletionTarget(ALL, null)?.number).toBe(4);
    expect(seasonCompletionTarget(ALL, { season: 1, episode: 1 })?.number).toBe(4);
  });

  test('temporada já vista (marcador nela ou em outra depois) não oferece a ação', () => {
    expect(seasonCompletionTarget(ALL, { season: 1, episode: 4 })).toBeNull();
    expect(seasonCompletionTarget(ALL, { season: 2, episode: 1 })).toBeNull();
  });

  test('temporada vazia não oferece ação; especiais seguem a própria trilha', () => {
    expect(seasonCompletionTarget([], null)).toBeNull();
    const specials = [ep(1, { season: 0 }), ep(2, { season: 0 })];
    expect(seasonCompletionTarget(specials, { season: 1, episode: 1 })?.number).toBe(2);
    expect(seasonCompletionTarget(specials, { season: 0, episode: 2 })).toBeNull();
  });
});

describe('progresso da série na ficha', () => {
  const seasons = [
    { number: 1, count: 10, name: 'Temporada 1' },
    { number: 2, count: 10, name: 'Temporada 2' },
  ];

  test('a barra diz quantos episódios faltam; sem marcador não há barra', () => {
    expect(seriesProgress(seasons, { season: 2, episode: 4 })).toEqual({ value: 0.7, label: '14 de 20 episódios' });
    expect(seriesProgress(seasons, null)).toBeNull();
    expect(seriesProgress([], { season: 1, episode: 1 })).toBeNull();
  });

  test('série marcada como assistida aparece inteira, mesmo com o marcador no meio', () => {
    expect(seriesProgress(seasons, { season: 1, episode: 3 }, 'watched')?.value).toBe(1);
    expect(seriesProgress(seasons, null, 'watched')?.label).toBe('20 de 20 episódios');
  });

  test('o seletor mostra o visto de cada temporada quando a série está na lista', () => {
    expect(seasons.map((s) => seasonLabel(s, { season: 2, episode: 4 }))).toEqual(['Temporada 1 · 10 de 10', 'Temporada 2 · 4 de 10']);
    expect(seasonLabel({ number: 1, count: 10, name: 'Temporada 1' }, null)).toBe('Temporada 1 · 10 ep.');
  });
});
