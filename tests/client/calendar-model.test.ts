import { describe, expect, test } from 'bun:test';
import { type AgendaEntry, calendarEventIcsPath, originOf, whereLabel } from '../../src/client/calendar/calendar-model.ts';
import type { CalendarInfoDto } from '../../src/client/api/index.ts';

const entry = (over: Partial<AgendaEntry> = {}): AgendaEntry => ({
  kind: 'episode',
  titleSource: 'tvmaze',
  titleSourceId: '1',
  titleName: 'Show <script>',
  mediaType: 'tv',
  posterUrl: null,
  date: '2026-11-20',
  seasonNumber: 2,
  episodeNumber: 1,
  episodeName: null,
  ...over,
});

const info = (over: Partial<CalendarInfoDto> = {}): CalendarInfoDto => ({
  origin: 'serie',
  where: 'stream',
  providers: [{ name: 'Netflix', url: 'https://www.netflix.com/' }],
  pageUrl: 'https://example.com/p',
  officialUrl: null,
  trailerKey: null,
  trailerSearchUrl: 'https://www.youtube.com/results?search_query=x',
  synopsis: 'Sinopse <img src=x onerror=alert(1)>',
  rating: 8.04,
  genres: ['Drama'],
  backdropUrl: null,
  ...over,
});

describe('agenda: regras do cartão', () => {
  test('origem sem ficha vem da fonte e do tipo', () => {
    expect(originOf(entry({ titleSource: 'anilist' }))).toBe('anime');
    expect(originOf(entry({ mediaType: 'movie', titleSource: 'tmdb' }))).toBe('filme');
    expect(originOf(entry())).toBe('serie');
  });

  test('rótulo de onde assistir', () => {
    expect(whereLabel(null)).toBe('');
    expect(whereLabel(info())).toBe('Streaming · Netflix');
    expect(whereLabel(info({ where: 'cinema', providers: [] }))).toBe('Nos cinemas');
  });

  test('link do .ics individual codifica os campos e só inclui temporada/episódio quando é episódio', () => {
    const url = new URL(calendarEventIcsPath(entry({ episodeName: 'Piloto & Ação' })), 'http://local');
    expect(url.pathname).toBe('/api/calendar/event.ics');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      kind: 'episode',
      source: 'tvmaze',
      sourceId: '1',
      mediaType: 'tv',
      title: 'Show <script>',
      date: '2026-11-20',
      season: '2',
      episode: '1',
      episodeName: 'Piloto & Ação',
    });
    const movie = new URL(
      calendarEventIcsPath(entry({ kind: 'movie', mediaType: 'movie', seasonNumber: null, episodeNumber: null })),
      'http://local',
    );
    expect(movie.searchParams.has('season')).toBe(false);
    expect(movie.searchParams.has('episode')).toBe(false);
    expect(movie.searchParams.get('kind')).toBe('movie');
  });
});
