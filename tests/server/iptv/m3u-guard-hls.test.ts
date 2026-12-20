import { afterEach, describe, expect, test } from 'bun:test';
import { assertPublicUrl, isPublicIp, setResolverForTests } from '../../../src/server/providers/iptv/guard.ts';
import { makeToken, readToken, rewriteManifest } from '../../../src/server/providers/iptv/hls.ts';
import { looksLikeM3u, parseM3u } from '../../../src/server/providers/iptv/m3u.ts';

const LIST = `\uFEFF#EXTM3U x-tvg-url="http://epg"\r
#EXTINF:-1 tvg-id="A.br" tvg-logo="https://img/a.png" group-title="News;Brasil",Canal A (720p)\r
#EXTVLCOPT:http-user-agent=X\r
https://a.example/live.m3u8\r
#EXTINF:-1 group-title="Kids",\r
https://b.example/no-name.m3u8
#EXTINF:-1,Canal C
rtmp://c.example/stream
#EXTINF:-1 tvg-name="Canal D" tvg-logo="javascript:alert(1)",
http://d.example:8080/live/u/p/1.ts
#EXTINF:-1,Sem URL
`;

describe('parseM3u', () => {
  test('lê nome, grupo, logo e id; ignora opções, URL não http e logo perigoso', () => {
    const out = parseM3u(LIST, 100);
    expect(out.map((e) => e.name)).toEqual(['Canal A (720p)', 'Canal D']);
    expect(out[0]).toEqual({ name: 'Canal A (720p)', url: 'https://a.example/live.m3u8', logo: 'https://img/a.png', group: 'News;Brasil', tvgId: 'A.br' });
    expect(out[1]?.logo).toBeNull();
  });
  test('respeita o teto e recusa o que não é lista', () => {
    const big = `#EXTM3U\n${Array.from({ length: 50 }, (_, i) => `#EXTINF:-1,C${i}\nhttps://x.example/${i}.m3u8`).join('\n')}`;
    expect(parseM3u(big, 10)).toHaveLength(10);
    expect(looksLikeM3u('<html>')).toBe(false);
    expect(looksLikeM3u(LIST)).toBe(true);
    expect(parseM3u('', 10)).toEqual([]);
  });
});

describe('guarda de SSRF', () => {
  afterEach(() => setResolverForTests());
  test('IPs que não são da internet pública', () => {
    for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.5', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1', '224.0.0.1']) expect(isPublicIp(ip)).toBe(false);
    for (const ip of ['8.8.8.8', '1.1.1.1', '2606:4700::1111', '::ffff:8.8.8.8']) expect(isPublicIp(ip)).toBe(true);
  });
  test('recusa esquema, credencial, IP privado e DNS que aponta para dentro; aceita host público', async () => {
    setResolverForTests(async (host) => (host === 'rebind.example' ? ['8.8.8.8', '127.0.0.1'] : host === 'ok.example' ? ['8.8.8.8'] : []));
    for (const bad of ['file:///etc/passwd', 'ftp://ok.example/x', 'http://u:p@ok.example/x', 'http://127.0.0.1/x', 'http://[::1]/x', 'http://rebind.example/x', 'http://nao-existe.example/x', 'lixo'])
      await expect(assertPublicUrl(bad)).rejects.toThrow();
    expect((await assertPublicUrl('http://ok.example:8080/live.m3u8')).hostname).toBe('ok.example');
  });
});

describe('proxy HLS', () => {
  test('token só vale para o que foi assinado', async () => {
    const token = await makeToken('https://cdn.example/seg1.ts');
    expect(await readToken(token)).toBe('https://cdn.example/seg1.ts');
    const [payload] = token.split('.');
    const forged = `${Buffer.from('http://127.0.0.1/admin').toString('base64url')}.${token.split('.')[1]}`;
    expect(await readToken(forged)).toBeNull();
    expect(await readToken(`${payload}.`)).toBeNull();
    expect(await readToken('lixo')).toBeNull();
  });
  test('reescreve variantes, segmentos relativos, chave e mapa; deixa tags e data: em paz', async () => {
    const manifest = `#EXTM3U
#EXT-X-KEY:METHOD=AES-128,URI="key.bin",IV=0x01
#EXT-X-MAP:URI="init.mp4"
#EXT-X-MEDIA:TYPE=AUDIO,URI="data:text/plain,x"
#EXTINF:6.0,
seg/1.ts
#EXTINF:6.0,
https://other.example/2.ts?a=1
`;
    const out = await rewriteManifest(manifest, 'https://cdn.example/live/index.m3u8');
    const proxied = [...out.matchAll(/\/api\/iptv\/hls\?t=([\w-]+\.[\w-]+)/g)].map((m) => m[1] as string);
    expect(proxied).toHaveLength(4);
    expect(await Promise.all(proxied.map(readToken))).toEqual(['https://cdn.example/live/key.bin', 'https://cdn.example/live/init.mp4', 'https://cdn.example/live/seg/1.ts', 'https://other.example/2.ts?a=1']);
    expect(out).toContain('URI="data:text/plain,x"');
    expect(out).toContain('#EXT-X-KEY:METHOD=AES-128');
    expect(out).not.toContain('seg/1.ts\n');
  });
});
