import { beforeEach, describe, expect, test } from 'bun:test';
import { getDb, openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { replaceEpisodes, upsertSeason, upsertTitle } from '../../src/server/repo/titles.ts';
import { tmdbRoutes } from '../../src/server/routes/tmdb.ts';

beforeEach(() => {
  resetDbForTests(openDb(':memory:'));
});

const seedShow = async (sourceId: string) => {
  const db = await getDb();
  const show = upsertTitle(db, {
    source: 'tmdb',
    sourceId,
    mediaType: 'tv',
    title: 'Série Salva',
    overview: 'Sinopse guardada.',
    releaseDate: '2024-03-01',
    voteAverage: 8.1,
  });
  const season = upsertSeason(db, show.id, { seasonNumber: 1, name: 'Temporada 1' });
  replaceEpisodes(db, season.id, [{ episodeNumber: 1, name: 'Piloto', overview: 'Começo.', airDate: '2024-03-01', runtime: 42 }]);
  return show;
};

describe('ficha TMDB a partir do banco local', () => {
  test('id de demonstração (não numérico) abre quando está salvo', async () => {
    await seedShow('demo-serie');
    const res = await tmdbRoutes.request('/tv/demo-serie');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ title: 'Série Salva', cached: true, seasons: [{ seasonNumber: 1, episodeCount: 1 }] });
  });

  test('episódios da temporada também vêm do banco quando a TMDB está sem chave', async () => {
    await seedShow('demo-serie');
    const res = await tmdbRoutes.request('/tv/demo-serie/season/1');
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.cached).toBe(true);
    expect(body.episodes).toEqual([
      {
        episodeNumber: 1,
        name: 'Piloto',
        overview: 'Começo.',
        airDate: '2024-03-01',
        runtime: 42,
        stillUrl: null,
      },
    ]);
  });

  test('id numérico salvo continua abrindo sem chave', async () => {
    await seedShow('1399');
    const res = await tmdbRoutes.request('/tv/1399');
    expect(res.status).toBe(200);
    expect((await res.json()).cached).toBe(true);
  });

  test('tipo errado não reaproveita a ficha de série', async () => {
    await seedShow('demo-serie');
    const res = await tmdbRoutes.request('/movie/demo-serie');
    expect(res.status).toBe(400);
  });

  test('sem nada salvo, o id inválido continua 400 e o título numérico 501', async () => {
    expect((await tmdbRoutes.request('/tv/demo-inexistente')).status).toBe(400);
    expect((await tmdbRoutes.request('/tv/1399')).status).toBe(501);
  });
});
