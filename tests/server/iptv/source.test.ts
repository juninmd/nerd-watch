import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { Hono } from 'hono';
import { setIptvFetchForTests } from '../../../src/server/providers/iptv/api.ts';
import { setResolverForTests } from '../../../src/server/providers/iptv/guard.ts';
import { handleOfUrl, isHlsRef, iptvSource, nameOfUrl, toItems, urlOfHandle } from '../../../src/server/providers/iptv/source.ts';
import { iptvRoutes } from '../../../src/server/routes/iptv.ts';

const PLAYLIST = `#EXTM3U
#EXTINF:-1 tvg-logo="https://img.example/a.png" group-title="News",Canal A
https://cdn.example/a/index.m3u8
#EXTINF:-1,Canal B
https://cdn.example/b/stream.mp4
#EXTINF:-1,Canal A de novo
https://cdn.example/a/index.m3u8
`;

let respond: (url: string, init?: RequestInit) => Response = () => new Response('', { status: 500 });
let calls: string[] = [];

beforeEach(() => {
  calls = [];
  setResolverForTests(async (host) => (host.endsWith('.example') ? ['8.8.8.8'] : ['127.0.0.1']));
  setIptvFetchForTests(async (url, init) => {
    calls.push(url);
    return respond(url, init);
  });
});
afterEach(() => {
  setResolverForTests();
  setIptvFetchForTests();
});

describe('handle e itens', () => {
  test('o link da lista vai e volta pelo handle; handle de outra fonte ou lixo não vira link', () => {
    const url = 'https://lists.example/br.m3u?u=a&p=b';
    expect(urlOfHandle(handleOfUrl(url))).toBe(url);
    expect(urlOfHandle(`iptv:${Buffer.from('file:///etc/passwd').toString('base64url')}`)).toBeNull();
    expect(urlOfHandle('peertube:a@b.example')).toBeNull();
    expect(nameOfUrl('https://lists.example/countries/br.m3u')).toBe('IPTV br');
    expect(nameOfUrl('https://lists.example/playlist.m3u8')).toBe('IPTV lists.example');
  });
  test('id estável por link, sem repetir canal, grupo vira segunda linha', () => {
    const items = toItems([
      { name: 'A', url: 'https://x.example/a.m3u8', logo: null, group: 'News', tvgId: null, referrer: null, userAgent: null },
      { name: 'A2', url: 'https://x.example/a.m3u8', logo: null, group: null, tvgId: null, referrer: null, userAgent: null },
      { name: 'B', url: 'https://x.example/b.m3u8', logo: null, group: null, tvgId: null, referrer: null, userAgent: null },
    ]);
    expect(items).toHaveLength(2);
    expect(items[0]?.caption).toBe('A\nNews');
    expect(items[0]?.messageId).toMatch(/^\d+$/);
    expect(Number.isSafeInteger(Number(items[0]?.messageId))).toBe(true);
    expect(toItems([{ name: 'A', url: 'https://x.example/a.m3u8', logo: null, group: null, tvgId: null, referrer: null, userAgent: null }])[0]?.messageId).toBe(items[0]?.messageId as string);
  });
  test('HLS é tudo que não tem extensão de vídeo comum', () => {
    expect(isHlsRef('https://x.example/a.m3u8')).toBe(true);
    expect(isHlsRef('http://x.example:8080/live/u/p/123')).toBe(true);
    expect(isHlsRef('https://x.example/film.mp4')).toBe(false);
    expect(isHlsRef('http://x.example/live/1.ts')).toBe(false);
  });
});

describe('source', () => {
  test('resolve valida a lista e conta os canais; lista devolve itens', async () => {
    respond = () => new Response(PLAYLIST);
    const resolved = await iptvSource.resolve(' https://lists.example/br.m3u ');
    expect(resolved.name).toBe('IPTV br (2)');
    expect(urlOfHandle(resolved.handle)).toBe('https://lists.example/br.m3u');
    expect((await iptvSource.list(resolved.handle)).map((i) => i.fileRef)).toEqual(['https://cdn.example/a/index.m3u8', 'https://cdn.example/b/stream.mp4']);
    expect(iptvSource.link(resolved.handle)).toBeNull();
  });
  test('recusa o que não é lista, host interno e esquema errado', async () => {
    respond = () => new Response('<html>oi</html>');
    await expect(iptvSource.resolve('https://lists.example/x')).rejects.toThrow('M3U');
    await expect(iptvSource.resolve('http://127.0.0.1/x.m3u')).rejects.toThrow();
    await expect(iptvSource.resolve('ftp://lists.example/x.m3u')).rejects.toThrow();
    expect(calls.some((u) => u.includes('127.0.0.1'))).toBe(false);
  });
  test('redirect para IP interno é barrado a cada salto', async () => {
    respond = (url) => (url.startsWith('https://lists.example') ? new Response(null, { status: 302, headers: { location: 'http://intern.local/x.m3u' } }) : new Response(PLAYLIST));
    await expect(iptvSource.resolve('https://lists.example/x.m3u')).rejects.toThrow();
    expect(calls).toEqual(['https://lists.example/x.m3u']);
  });
  test('play devolve o manifesto reescrito e repassa vídeo comum', async () => {
    respond = (url) =>
      url.endsWith('.m3u8')
        ? new Response('#EXTM3U\n#EXTINF:6,\nseg1.ts\n', { headers: { 'content-type': 'text/plain' } })
        : new Response('bytes', { headers: { 'content-type': 'video/mp4' } });
    const hls = await iptvSource.play({ handle: 'x', fileRef: 'https://cdn.example/a/index.m3u8', range: undefined });
    expect(hls.headers.get('content-type')).toBe('application/vnd.apple.mpegurl');
    expect(await hls.text()).toMatch(/^#EXTM3U\n#EXTINF:6,\n\/api\/iptv\/hls\?t=/);
    const mp4 = await iptvSource.play({ handle: 'x', fileRef: 'https://cdn.example/b/stream.mp4', range: 'bytes=0-9' });
    expect(await mp4.text()).toBe('bytes');
  });
  test('play manda o Referer e o User-Agent do canal, também nos segmentos', async () => {
    const seen: Record<string, string>[] = [];
    respond = (url, init) => {
      seen.push(Object.fromEntries(new Headers(init?.headers).entries()));
      return url.endsWith('.m3u8') ? new Response('#EXTM3U\n#EXTINF:6,\nseg1.ts\n') : new Response('seg', { headers: { 'content-type': 'video/mp2t' } });
    };
    const [item] = toItems([{ name: 'A', url: 'https://cdn.example/a/index.m3u8', logo: null, group: null, tvgId: null, referrer: 'https://site.example/', userAgent: 'Player/1.0' }]);
    expect(item?.fileRef).toContain('#nw-r=');
    const manifest = await (await iptvSource.play({ handle: 'x', fileRef: item?.fileRef as string, range: undefined })).text();
    await new Hono().route('/api/iptv', iptvRoutes).request(/\/api\/iptv\/hls\?t=\S+/.exec(manifest)?.[0] as string, { headers: { Host: 'localhost' } });
    expect(seen.map((h) => [h.referer, h['user-agent']])).toEqual([
      ['https://site.example/', 'Player/1.0'],
      ['https://site.example/', 'Player/1.0'],
    ]);
  });
  test('corpo que não é manifesto nem vídeo vira erro claro', async () => {
    respond = () => new Response('<html>login</html>', { headers: { 'content-type': 'text/html' } });
    const res = await iptvSource.play({ handle: 'x', fileRef: 'https://cdn.example/a/live', range: undefined });
    expect(res.status).toBe(502);
  });
});

describe('rota do proxy', () => {
  const app = new Hono().route('/api/iptv', iptvRoutes);
  test('token inválido é 403 e não busca nada; token do manifesto serve o segmento', async () => {
    respond = () => new Response('seg', { headers: { 'content-type': 'video/mp2t' } });
    expect((await app.request('/api/iptv/hls?t=lixo', { headers: { Host: 'localhost' } })).status).toBe(403);
    expect(calls).toHaveLength(0);
    respond = (url) => (url.endsWith('.m3u8') ? new Response('#EXTM3U\n#EXTINF:6,\nseg1.ts\n') : new Response('seg', { headers: { 'content-type': 'video/mp2t' } }));
    const manifest = await (await iptvSource.play({ handle: 'x', fileRef: 'https://cdn.example/a/index.m3u8', range: undefined })).text();
    const path = /\/api\/iptv\/hls\?t=\S+/.exec(manifest)?.[0] as string;
    const seg = await app.request(path, { headers: { Host: 'localhost' } });
    expect(seg.status).toBe(200);
    expect(await seg.text()).toBe('seg');
    expect(calls.at(-1)).toBe('https://cdn.example/a/seg1.ts');
  });
});
