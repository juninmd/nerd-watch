import { afterEach, describe, expect, test } from 'bun:test';
import { parseLogo, setCinemetaFetchForTests } from '../../src/server/providers/cinemeta.ts';
import { resetTvmazeRateLimitForTests } from '../../src/server/providers/tvmaze.ts';
import { titleLogoRoutes } from '../../src/server/routes/title-logo.ts';

const realFetch = globalThis.fetch;
const LOGO = 'https://images.metahub.space/logo/medium/tt8800001/img';
afterEach(() => {
  setCinemetaFetchForTests();
  globalThis.fetch = realFetch;
  resetTvmazeRateLimitForTests();
});

describe('logo do título via Cinemeta', () => {
  // O endereço vira `src` no cliente: outro host faria o app chamar um servidor escolhido por terceiros.
  test('aceita só o servidor de imagens do Cinemeta', () => {
    expect(parseLogo({ meta: { logo: LOGO } })).toBe(LOGO);
    expect(parseLogo({ meta: { logo: 'https://rastreador.example/logo.png' } })).toBeNull();
    expect(parseLogo({ meta: { logo: 'https://images.metahub.space/a") url(x' } })).toBeNull();
    expect(parseLogo({ meta: {} })).toBeNull();
    expect(parseLogo(null)).toBeNull();
  });

  test('série da TVmaze é traduzida para a id do IMDb antes de pedir o logo', async () => {
    globalThis.fetch = (async () => Response.json({ name: 'Série', externals: { imdb: 'tt8800001' } })) as unknown as typeof fetch;
    const seen: string[] = [];
    setCinemetaFetchForTests(async (url) => {
      seen.push(url);
      return Response.json({ meta: { logo: LOGO } });
    });
    const res = await titleLogoRoutes.request('/?source=tvmaze&id=880001&mediaType=tv');
    expect(await res.json()).toEqual({ logoUrl: LOGO });
    expect(seen).toEqual(['https://v3-cinemeta.strem.io/meta/series/tt8800001.json']);
  });

  test('id ou fonte fora do formato é 400 e não chega à rede', async () => {
    let called = false;
    setCinemetaFetchForTests(async () => {
      called = true;
      return Response.json({});
    });
    for (const q of ['source=imdb&id=tt1/../x', 'source=tvmaze&id=abc', 'source=outra&id=1', '']) expect((await titleLogoRoutes.request(`/?${q}`)).status).toBe(400);
    expect(called).toBe(false);
  });

  test('Cinemeta fora do ar deixa a tela só com o nome e não guarda a falha', async () => {
    setCinemetaFetchForTests(async () => new Response('erro', { status: 503 }));
    const res = await titleLogoRoutes.request('/?source=imdb&id=tt8800002&mediaType=movie');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ logoUrl: null });
    expect(res.headers.get('Cache-Control')).toBe('no-store');
  });
});
