import { afterEach, describe, expect, test } from 'bun:test';
import { parseImdbRating, setCinemetaFetchForTests } from '../../src/server/providers/cinemeta.ts';
import { imdbRatingRoutes } from '../../src/server/routes/imdb-rating.ts';

afterEach(() => setCinemetaFetchForTests());

describe('nota do IMDb via Cinemeta', () => {
  test('lê a nota e descarta valor vazio ou fora de 0–10', () => {
    expect(parseImdbRating({ meta: { imdbRating: '9.0' } })).toBe(9);
    expect(parseImdbRating({ meta: { imdbRating: '8.67' } })).toBe(8.7);
    expect(parseImdbRating({ meta: { imdbRating: '' } })).toBeNull();
    expect(parseImdbRating({ meta: { imdbRating: '42' } })).toBeNull();
    expect(parseImdbRating({})).toBeNull();
  });

  test('a rota pede a série certa e devolve a nota', async () => {
    const seen: string[] = [];
    setCinemetaFetchForTests(async (url) => {
      seen.push(url);
      return Response.json({ meta: { imdbRating: '9.1' } });
    });
    const res = await imdbRatingRoutes.request('/?imdbId=tt2861425&mediaType=tv');
    expect(await res.json()).toEqual({ rating: 9.1 });
    expect(seen).toEqual(['https://v3-cinemeta.strem.io/meta/series/tt2861425.json']);
  });

  // O id vai para a URL do Cinemeta: só o formato `tt` + dígitos passa.
  test('id fora do formato é 400 e não chega à rede', async () => {
    let called = false;
    setCinemetaFetchForTests(async () => {
      called = true;
      return Response.json({});
    });
    expect((await imdbRatingRoutes.request('/?imdbId=tt1/../../x')).status).toBe(400);
    expect((await imdbRatingRoutes.request('/')).status).toBe(400);
    expect(called).toBe(false);
  });

  test('Cinemeta fora do ar vira 502, sem derrubar a ficha', async () => {
    setCinemetaFetchForTests(async () => new Response('erro', { status: 503 }));
    expect((await imdbRatingRoutes.request('/?imdbId=tt7777777&mediaType=movie')).status).toBe(502);
  });
});
