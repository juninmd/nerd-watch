import { describe, expect, test } from 'bun:test';
import { calendarRoutes } from '../../src/server/routes/calendar.ts';
import { calendarEventIcsPath } from '../../src/client/calendar/calendar-model.ts';
import { parseCalendarEventQuery } from '../../src/server/calendar/event-query.ts';

const unfold = (ics: string): string[] => ics.replace(/\r\n[ \t]/g, '').split('\r\n');

const episodeQuery = (over: Record<string, string> = {}): string => {
  const params = new URLSearchParams({
    kind: 'episode',
    source: 'tmdb',
    sourceId: 'demo-horizonte-vermelho',
    mediaType: 'tv',
    title: 'Horizonte Vermelho',
    date: '2026-12-30',
    season: '2',
    episode: '5',
    episodeName: 'Resposta 5',
    ...over,
  });
  return params.toString();
};

const movieQuery = (over: Record<string, string> = {}): string => {
  const params = new URLSearchParams({
    kind: 'movie',
    source: 'tmdb',
    sourceId: 'demo-constelacao-zero',
    mediaType: 'movie',
    title: 'Constelação Zero',
    date: '2027-01-05',
    ...over,
  });
  return params.toString();
};

describe('parseCalendarEventQuery', () => {
  test('monta episódio com temporada, número e nome', () => {
    const entry = parseCalendarEventQuery(new URLSearchParams(episodeQuery()));
    expect(entry).toMatchObject({
      kind: 'episode',
      titleSource: 'tmdb',
      titleSourceId: 'demo-horizonte-vermelho',
      titleName: 'Horizonte Vermelho',
      date: '2026-12-30',
      seasonNumber: 2,
      episodeNumber: 5,
      episodeName: 'Resposta 5',
    });
  });

  test('filme não exige temporada nem episódio e ignora os campos se vierem', () => {
    const entry = parseCalendarEventQuery(new URLSearchParams(movieQuery({ season: '2', episode: '5' })));
    expect(entry).toMatchObject({ kind: 'movie', seasonNumber: null, episodeNumber: null, episodeName: null });
  });

  test('rejeita campos ausentes, inválidos ou com quebra de linha', () => {
    expect(parseCalendarEventQuery(new URLSearchParams(episodeQuery({ kind: 'serie' })))).toBe('kind deve ser episode ou movie');
    expect(parseCalendarEventQuery(new URLSearchParams(episodeQuery({ source: 'pirata' })))).toBe('source inválido');
    expect(parseCalendarEventQuery(new URLSearchParams(episodeQuery({ sourceId: '' })))).toBe('sourceId inválido');
    expect(parseCalendarEventQuery(new URLSearchParams(episodeQuery({ mediaType: 'anime' })))).toBe('mediaType inválido');
    expect(parseCalendarEventQuery(new URLSearchParams(episodeQuery({ title: 'x'.repeat(201) })))).toBe('title inválido');
    expect(parseCalendarEventQuery(new URLSearchParams(episodeQuery({ title: 'Série\r\nBEGIN:VALARM' })))).toBe('title inválido');
    expect(parseCalendarEventQuery(new URLSearchParams(episodeQuery({ date: '2026-02-30' })))).toBe('date inválido');
    for (const season of ['-1', '00', '01', '1.5', '10000', '']) {
      expect(parseCalendarEventQuery(new URLSearchParams(episodeQuery({ season })))).toBe('season e episode inválidos');
    }
    expect(parseCalendarEventQuery(new URLSearchParams(episodeQuery({ episode: 'abc' })))).toBe('season e episode inválidos');
    expect(parseCalendarEventQuery(new URLSearchParams(episodeQuery({ episodeName: 'a\nb' })))).toBe('episodeName inválido');
  });

  test('aceita especial (temporada 0) e episódio 0, como a TMDB numera', () => {
    const special = parseCalendarEventQuery(new URLSearchParams(episodeQuery({ season: '0', episode: '3' })));
    expect(special).toMatchObject({ seasonNumber: 0, episodeNumber: 3 });
    const pilot = parseCalendarEventQuery(new URLSearchParams(episodeQuery({ season: '1', episode: '0' })));
    expect(pilot).toMatchObject({ seasonNumber: 1, episodeNumber: 0 });
  });

  test('episodeName vazio vira nulo', () => {
    const entry = parseCalendarEventQuery(new URLSearchParams(episodeQuery({ episodeName: '  ' })));
    expect(entry).toMatchObject({ episodeName: null });
  });
});

describe('GET /api/calendar/event.ics', () => {
  test('devolve um VCALENDAR com o episódio, UID estável e anexo', async () => {
    const res = await calendarRoutes.request(`/event.ics?${episodeQuery()}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/calendar; charset=utf-8');
    expect(res.headers.get('content-disposition')).toBe('attachment; filename="nerd-watch-evento.ics"');

    const lines = unfold(await res.text());
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines.filter((l) => l === 'BEGIN:VEVENT')).toHaveLength(1);
    expect(lines).toContain('UID:episode|tmdb|demo-horizonte-vermelho|S2E5@nerd-watch');
    expect(lines).toContain('DTSTART;VALUE=DATE:20261230');
    expect(lines).toContain('DTEND;VALUE=DATE:20261231');
    expect(lines).toContain('SUMMARY:Horizonte Vermelho · T2 Ep 5');
    expect(lines).toContain('DESCRIPTION:Resposta 5');
    expect(lines).toContain('END:VCALENDAR');
  });

  test('o link que a Agenda monta para um especial baixa o evento', async () => {
    const path = calendarEventIcsPath({
      kind: 'episode',
      titleSource: 'tmdb',
      titleSourceId: 'demo-horizonte-vermelho',
      titleName: 'Horizonte Vermelho',
      mediaType: 'tv',
      posterUrl: null,
      date: '2026-12-30',
      seasonNumber: 0,
      episodeNumber: 1,
      episodeName: 'Especial de Natal',
    });
    const res = await calendarRoutes.request(path.replace('/api/calendar', ''));
    expect(res.status).toBe(200);
    const lines = unfold(await res.text());
    expect(lines).toContain('UID:episode|tmdb|demo-horizonte-vermelho|S0E1@nerd-watch');
    expect(lines).toContain('SUMMARY:Horizonte Vermelho · Especial 1');
  });

  test('filme vira evento de estreia de dia inteiro', async () => {
    const res = await calendarRoutes.request(`/event.ics?${movieQuery()}`);
    expect(res.status).toBe(200);
    const lines = unfold(await res.text());
    expect(lines).toContain('DTSTART;VALUE=DATE:20270105');
    expect(lines).toContain('SUMMARY:Constelação Zero (estreia)');
  });

  test('escapa vírgula e ponto e vírgula no título', async () => {
    const res = await calendarRoutes.request(`/event.ics?${movieQuery({ title: 'Corte, Ação; Final' })}`);
    const body = await res.text();
    expect(unfold(body)).toContain('SUMMARY:Corte\\, Ação\\; Final (estreia)');
  });

  test('query inválida responde 400 com JSON', async () => {
    const res = await calendarRoutes.request(`/event.ics?${episodeQuery({ date: 'ontem' })}`);
    expect(res.status).toBe(400);
    expect(await res.json()).toEqual({ error: 'date inválido' });
  });
});
