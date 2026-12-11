import { afterEach, describe, expect, test } from 'bun:test';
import { setPeertubeOpenFetchForTests } from '../../src/server/providers/peertube/open.ts';
import { peertubeOpenRoutes } from '../../src/server/routes/peertube-open.ts';

afterEach(() => setPeertubeOpenFetchForTests());

const UUID = 'c07430ac-b0f5-44b5-9ec9-b310e01de1cf';
/** O cache de fichas é por host/uuid: cada teste usa o seu para não herdar a resposta do anterior. */
const U2 = 'c07430ac-b0f5-44b5-9ec9-b310e01de1c2';
const U3 = 'c07430ac-b0f5-44b5-9ec9-b310e01de1c3';
const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const row = (over: Record<string, unknown> = {}) => ({
  uuid: UUID,
  name: 'Metropolis',
  duration: 8271,
  licence: { id: 7, label: 'Public Domain Dedication' },
  thumbnailUrl: 'https://sepiasearch.org/images-proxy/a/b/c',
  channel: { name: 'cine', displayName: 'Cine', host: 'peertube.uno' },
  nsfw: false,
  isLive: false,
  ...over,
});

describe('GET /api/peertube-open/search', () => {
  test('pede só licenças livres e mantém só o que passa nos filtros', async () => {
    const calls: string[] = [];
    setPeertubeOpenFetchForTests(async (url) => {
      calls.push(url);
      return json({
        data: [
          row(),
          row({ licence: null }),
          row({ nsfw: true }),
          row({ name: 'Sex Madness' }),
          row({ channel: { name: 'x', host: '127.0.0.1' } }),
          row({ thumbnailUrl: 'https://evil.example/x.jpg' }),
        ],
      });
    });
    const res = await peertubeOpenRoutes.request('/search?q=metropolis');
    expect(res.status).toBe(200);
    const { results } = await res.json();
    expect(results.map((r: { thumbnailUrl: string | null }) => r.thumbnailUrl)).toEqual(['https://sepiasearch.org/images-proxy/a/b/c', null]);
    expect(results[0]).toMatchObject({
      host: 'peertube.uno',
      uuid: UUID,
      license: 'Public Domain Dedication',
      pageUrl: `https://peertube.uno/videos/watch/${UUID}`,
    });
    const url = new URL(calls[0] as string);
    expect(url.searchParams.get('search')).toBe('metropolis');
    expect(url.searchParams.getAll('licenceOneOf')).toHaveLength(7);
    expect(url.searchParams.get('nsfw')).toBe('false');
  });

  test('502 quando o Sepia falha e 400 para consulta com controle', async () => {
    setPeertubeOpenFetchForTests(async () => json({}, 500));
    expect((await peertubeOpenRoutes.request('/search?q=falha')).status).toBe(502);
    expect((await peertubeOpenRoutes.request('/search?q=a%00b')).status).toBe(400);
  });
});

describe('GET /api/peertube-open/:host/:uuid', () => {
  const detail = (over: Record<string, unknown> = {}) =>
    json({
      ...row(),
      description: 'Clássico',
      files: [{ fileUrl: `https://peertube.uno/static/web-videos/${UUID}-720.mp4`, resolution: { id: 720 } }],
      ...over,
    });

  test('devolve o arquivo direto, a licença e o embed', async () => {
    setPeertubeOpenFetchForTests(async () => detail());
    const res = await peertubeOpenRoutes.request(`/peertube.uno/${UUID}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({
      videoUrl: `https://peertube.uno/static/web-videos/${UUID}-720.mp4`,
      embedUrl: `https://peertube.uno/videos/embed/${UUID}`,
      licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
      description: 'Clássico',
    });
  });

  test('só HLS vira embed (videoUrl nulo)', async () => {
    setPeertubeOpenFetchForTests(async () => detail({ uuid: U2, files: [] }));
    const body = await (await peertubeOpenRoutes.request(`/peertube.uno/${U2}`)).json();
    expect(body.videoUrl).toBeNull();
  });

  test('recusa host interno, uuid ruim e vídeo sem licença livre', async () => {
    let called = 0;
    setPeertubeOpenFetchForTests(async () => {
      called++;
      return detail({ uuid: U3, licence: null });
    });
    expect((await peertubeOpenRoutes.request(`/127.0.0.1/${UUID}`)).status).toBe(400);
    expect((await peertubeOpenRoutes.request('/peertube.uno/nao-e-uuid')).status).toBe(400);
    expect(called).toBe(0);
    expect((await peertubeOpenRoutes.request(`/peertube.uno/${U3}`)).status).toBe(404);
  });
});
