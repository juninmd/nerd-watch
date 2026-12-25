import { afterEach, describe, expect, test } from 'bun:test';
import { isNasaId, pickNasaVideoUrl } from '../../src/server/providers/nasa.ts';
import { nasaRoutes } from '../../src/server/routes/nasa.ts';

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

const jsonResponse = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const item = (nasaId: string, title: string, mediaType = 'video') => ({
  data: [
    {
      nasa_id: nasaId,
      title,
      media_type: mediaType,
      date_created: '2026-09-02T00:00:00Z',
      center: 'HQ',
      description: '<p>Uma <b>descrição</b> &amp; teste</p>',
    },
  ],
  links: [{ href: `https://images-assets.nasa.gov/video/${nasaId}/${nasaId}~thumb.jpg`, rel: 'preview', render: 'image' }],
});

const asset = (nasaId: string) => ({
  collection: {
    items: [
      { href: `http://images-assets.nasa.gov/video/${nasaId}/${nasaId}~orig.mp4` },
      { href: `http://images-assets.nasa.gov/video/${nasaId}/${nasaId}~mobile.mp4` },
      { href: `http://images-assets.nasa.gov/video/${nasaId}/${nasaId}.srt` },
    ],
  },
});

describe('GET /api/nasa/search', () => {
  test('mapeia só vídeos e leva o termo para a API', async () => {
    const calls: string[] = [];
    globalThis.fetch = (async (url: string) => {
      calls.push(String(url));
      return jsonResponse({ collection: { items: [item('Artemis Origins', 'Artemis Origins'), item('Foto', 'Foto', 'image'), item('adulto', 'Sex Madness')] } });
    }) as unknown as typeof fetch;

    const res = await nasaRoutes.request('/search?q=artemis%20teste');
    expect(res.status).toBe(200);
    const { results } = await res.json();
    expect(results).toHaveLength(1);
    expect(results[0]).toMatchObject({ nasaId: 'Artemis Origins', year: '2026', center: 'HQ', description: 'Uma descrição & teste' });
    expect(results[0].thumbnailUrl).toContain('~thumb.jpg');
    const url = new URL(calls[0] as string);
    expect(url.searchParams.get('q')).toBe('artemis teste');
    expect(url.searchParams.get('media_type')).toBe('video');
  });

  test('400 para consulta longa/controle e 502 quando a NASA falha', async () => {
    let called = 0;
    globalThis.fetch = (async () => {
      called++;
      return jsonResponse({}, 500);
    }) as unknown as typeof fetch;
    expect((await nasaRoutes.request(`/search?q=${'a'.repeat(201)}`)).status).toBe(400);
    expect((await nasaRoutes.request('/search?q=x%00y')).status).toBe(400);
    expect(called).toBe(0);
    expect((await nasaRoutes.request('/search?q=artemis')).status).toBe(502);
  });
});

describe('GET /api/nasa/:nasaId', () => {
  test('devolve o MP4 leve, a legenda e a licença', async () => {
    const id = 'Artemis Origins';
    const calls: string[] = [];
    globalThis.fetch = (async (url: string) => {
      const u = String(url);
      calls.push(u);
      return jsonResponse(u.includes('/asset/') ? asset(id) : { collection: { items: [item(id, 'Artemis Origins')] } });
    }) as unknown as typeof fetch;

    const res = await nasaRoutes.request(`/${encodeURIComponent(id)}`);
    expect(res.status).toBe(200);
    expect(new URL(calls.find((u) => u.includes('/search')) as string).searchParams.get('nasa_id')).toBe(id);
    const body = await res.json();
    expect(body.videoUrl).toBe('https://images-assets.nasa.gov/video/Artemis%20Origins/Artemis%20Origins~mobile.mp4');
    expect(body.subtitleUrl).toContain('.srt');
    expect(body.license).toContain('NASA');
  });

  test('400 para id com barra ou controle, sem tocar a rede', async () => {
    let called = 0;
    globalThis.fetch = (async () => {
      called++;
      return jsonResponse({});
    }) as unknown as typeof fetch;
    expect((await nasaRoutes.request('/a%2Fb')).status).not.toBe(200);
    expect((await nasaRoutes.request('/abc%00def')).status).not.toBe(200);
    expect(called).toBe(0);
  });

  test('404 quando a NASA não devolve o vídeo', async () => {
    globalThis.fetch = (async () => jsonResponse({ collection: { items: [] } })) as unknown as typeof fetch;
    expect((await nasaRoutes.request('/inexistente')).status).toBe(404);
  });
});

describe('pickNasaVideoUrl', () => {
  test('prefere mobile, depois preview, e converte http em https', () => {
    const base = 'http://images-assets.nasa.gov/video/x/x';
    expect(pickNasaVideoUrl([`${base}~orig.mp4`, `${base}~preview.mp4`])).toBe(`${base.replace('http:', 'https:')}~preview.mp4`);
    expect(pickNasaVideoUrl([`${base}~small.mp4`, `${base}~mobile.mp4`])).toBe(`${base.replace('http:', 'https:')}~mobile.mp4`);
    expect(pickNasaVideoUrl([`${base}~orig.mp4`])).toBe(`${base.replace('http:', 'https:')}~orig.mp4`);
  });

  test('ignora host estranho e o que não é MP4', () => {
    expect(pickNasaVideoUrl(['https://evil.example.com/x.mp4', 'https://images-assets.nasa.gov/x.srt', 'https://images-assets.nasa.gov/x.jpg'])).toBeNull();
    expect(pickNasaVideoUrl([])).toBeNull();
  });
});

describe('isNasaId', () => {
  test('aceita espaço, apóstrofo e travessão; recusa barra, consulta e controle', () => {
    expect(isNasaId("NHQ_2021_NASA's Final Launch – 10th")).toBe(true);
    expect(isNasaId('Artemis Origins')).toBe(true);
    for (const bad of ['', ' a', 'a ', 'a/b', 'a\\b', 'a?b', 'a#b', 'a\u0000b']) expect(isNasaId(bad)).toBe(false);
  });
});
