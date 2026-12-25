import { beforeEach, describe, expect, test } from 'bun:test';
import { openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { libraryRoutes } from '../../src/server/routes/library.ts';
import { manualTitleRoutes, parseManualTitle } from '../../src/server/routes/manual-titles.ts';

beforeEach(() => resetDbForTests(openDb(':memory:')));

const post = (body: unknown) => manualTitleRoutes.request('/', { method: 'POST', body: JSON.stringify(body) });

describe('títulos manuais', () => {
  test('cria, entra na biblioteca como "quero ver" e abre pela própria rota', async () => {
    const res = await post({ title: 'Curta da família', mediaType: 'movie', year: 1998, posterUrl: 'https://img.example/p.jpg' });
    expect(res.status).toBe(201);
    const created = await res.json();
    expect(created.watchStatus).toBe('want');
    expect(created.title.source).toBe('manual');
    expect(created.title.posterUrl).toBe('https://img.example/p.jpg');
    const list = await (await libraryRoutes.request('/')).json();
    expect(list.items).toHaveLength(1);
    const got = await (await manualTitleRoutes.request(`/${created.title.sourceId}`)).json();
    expect(got.title.title).toBe('Curta da família');
  });

  test('edita só título manual e devolve 404 para id desconhecido', async () => {
    const created = await (await post({ title: 'A', mediaType: 'tv' })).json();
    const res = await manualTitleRoutes.request(`/${created.title.sourceId}`, {
      method: 'PATCH',
      body: JSON.stringify({ title: 'B', mediaType: 'tv', overview: 'nota' }),
    });
    expect((await res.json()).title.title).toBe('B');
    expect((await manualTitleRoutes.request('/nao-existe')).status).toBe(404);
  });

  test('recusa pôster sem https, ano futuro e título vazio', async () => {
    expect((await post({ title: 'X', mediaType: 'movie', posterUrl: 'javascript:alert(1)' })).status).toBe(400);
    expect((await post({ title: 'X', mediaType: 'movie', posterUrl: 'http://img/p.jpg' })).status).toBe(400);
    expect((await post({ title: '  ', mediaType: 'movie' })).status).toBe(400);
    expect(() => parseManualTitle({ title: 'X', mediaType: 'movie', year: 2031 }, new Date('2030-06-01'))).toThrow();
    expect(parseManualTitle({ title: 'X', mediaType: 'movie', year: 2030 }, new Date('2030-06-01')).releaseDate).toBe('2030-01-01');
  });
});
