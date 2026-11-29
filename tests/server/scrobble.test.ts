import { beforeEach, describe, expect, test } from 'bun:test';
import type { Database } from 'bun:sqlite';
import { getDb, openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { getLibraryEntryByTitle, upsertLibraryEntry } from '../../src/server/repo/library.ts';
import { upsertTitle } from '../../src/server/repo/titles.ts';
import { scrobbleRoutes } from '../../src/server/routes/scrobble.ts';
import { nameKey } from '../../src/server/scrobble/apply.ts';
import { parseJellyfinEvent } from '../../src/server/scrobble/jellyfin.ts';

let db: Database;
beforeEach(async () => {
  resetDbForTests(openDb(':memory:'));
  db = await getDb();
});

const title = (sourceId: string, mediaType: 'movie' | 'tv', name: string, releaseDate: string | null = null) =>
  upsertTitle(db, { source: 'tmdb', sourceId, mediaType, title: name, overview: null, posterPath: null, backdropPath: null, releaseDate, voteAverage: null });

const send = async (body: Record<string, unknown>) =>
  (await scrobbleRoutes.request('/jellyfin', { method: 'POST', body: JSON.stringify(body) })).json();

const stop = (extra: Record<string, unknown>) => ({ NotificationType: 'PlaybackStop', PlayedToCompletion: 'True', ...extra });

describe('evento do Jellyfin', () => {
  test('só fim de reprodução conta: início, pausa e parada no meio são ignorados', () => {
    expect(parseJellyfinEvent({ NotificationType: 'PlaybackStart', ItemType: 'Movie', Name: 'X' })).toBeNull();
    expect(parseJellyfinEvent({ NotificationType: 'PlaybackStop', PlayedToCompletion: 'false', ItemType: 'Movie', Name: 'X' })).toBeNull();
    expect(parseJellyfinEvent(stop({ ItemType: 'Audio', Name: 'X' }))).toBeNull();
  });

  test('aceita números como texto (o template renderiza string) e recusa lixo', () => {
    expect(parseJellyfinEvent(stop({ ItemType: 'Episode', SeriesName: 'Dark', SeasonNumber: '2', EpisodeNumber: '03' }))).toEqual({
      kind: 'episode',
      seriesName: 'Dark',
      season: 2,
      episode: 3,
    });
    expect(parseJellyfinEvent(stop({ ItemType: 'Episode', SeriesName: 'Dark', SeasonNumber: '-1', EpisodeNumber: '1' }))).toBeNull();
    expect(parseJellyfinEvent(stop({ ItemType: 'Movie', Provider_tmdb: '1; DROP', Name: '' }))).toBeNull();
  });

  test('nome casa sem acento, caixa, pontuação nem ano entre parênteses', () => {
    expect(nameKey('Dark (2017)')).toBe(nameKey('dark'));
    expect(nameKey('A Casa do Dragão')).toBe(nameKey('a casa do dragao'));
  });
});

describe('POST /api/scrobble/jellyfin', () => {
  test('filme pelo id TMDB vira "assisti"', async () => {
    const t = title('603', 'movie', 'Matrix');
    upsertLibraryEntry(db, t.id, { watchStatus: 'want' });
    const out = await send(stop({ ItemType: 'Movie', Provider_tmdb: '603', Name: 'The Matrix' }));
    expect(out).toEqual({ status: 'marked', titleId: t.id });
    expect(getLibraryEntryByTitle(db, t.id)?.watch_status).toBe('watched');
  });

  test('episódio avança o marcador da série da biblioteca e nunca volta', async () => {
    const t = title('70523', 'tv', 'Dark');
    upsertLibraryEntry(db, t.id, { watchStatus: 'want' });
    expect((await send(stop({ ItemType: 'Episode', SeriesName: 'Dark (2017)', SeasonNumber: '1', EpisodeNumber: '4' }))).status).toBe('marked');
    const entry = getLibraryEntryByTitle(db, t.id);
    expect([entry?.watch_status, entry?.current_season, entry?.current_episode]).toEqual(['watching', 1, 4]);
    expect(await send(stop({ ItemType: 'Episode', SeriesName: 'Dark', SeasonNumber: '1', EpisodeNumber: '2' }))).toEqual({ status: 'ignored', reason: 'not_newer' });
    expect(getLibraryEntryByTitle(db, t.id)?.current_episode).toBe(4);
  });

  test('série fora da biblioteca ou com nome repetido não é adivinhada', async () => {
    title('1', 'tv', 'Sem lista');
    const ep = stop({ ItemType: 'Episode', SeriesName: 'Sem lista', SeasonNumber: '1', EpisodeNumber: '1' });
    expect(await send(ep)).toEqual({ status: 'ignored', reason: 'not_found' });
    for (const id of ['2', '3']) upsertLibraryEntry(db, title(id, 'tv', 'The Office').id, { watchStatus: 'watching' });
    expect(await send(stop({ ItemType: 'Episode', SeriesName: 'The Office', SeasonNumber: '1', EpisodeNumber: '1' }))).toEqual({ status: 'ignored', reason: 'ambiguous' });
  });

  test('filme que só está no cache de busca, fora da biblioteca, não vira entrada', async () => {
    title('604', 'movie', 'Só cache');
    expect(await send(stop({ ItemType: 'Movie', Provider_tmdb: '604', Name: 'Outro nome' }))).toEqual({ status: 'ignored', reason: 'not_found' });
  });

  test('evento que não é fim de reprodução responde 200 sem gravar', async () => {
    const res = await scrobbleRoutes.request('/jellyfin', { method: 'POST', body: JSON.stringify({ NotificationType: 'PlaybackProgress' }) });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: 'ignored', reason: 'not_completed' });
  });
});
