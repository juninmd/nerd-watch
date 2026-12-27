import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { Hono } from 'hono';
import { setIptvFetchForTests } from '../../../src/server/providers/iptv/api.ts';
import { setResolverForTests } from '../../../src/server/providers/iptv/guard.ts';
import { handleOfXtream, iptvSource, preferHls, toItems, xtreamOfHandle } from '../../../src/server/providers/iptv/source.ts';
import { parseStatus, parseXtreamLogin, streamUrl, xtreamFromListUrl } from '../../../src/server/providers/iptv/xtream.ts';
import { iptvRoutes } from '../../../src/server/routes/iptv.ts';

const LIVE = [
  { stream_id: 11, name: 'Canal Um', stream_icon: 'https://img.example/1.png', category_id: '1', epg_channel_id: 'um.br' },
  { stream_id: 12, name: 'Canal Dois', stream_icon: '', category_id: '2' },
  { stream_id: 13, name: 'Canal Três', category_id: '2' },
  { stream_id: 'x', name: 'Id inválido', category_id: '1' },
];
const VOD = [
  { stream_id: 21, name: 'Filme A', container_extension: 'mp4', category_id: '5' },
  { stream_id: 22, name: 'Filme B', container_extension: 'mkv', category_id: '5' },
];
const OK = { user_info: { auth: 1, status: 'Active', exp_date: '1893456000', max_connections: '2', active_cons: '0' } };

let calls: string[] = [];
let auth = true;
beforeEach(() => {
  calls = [];
  auth = true;
  setResolverForTests(async () => ['8.8.8.8']);
  setIptvFetchForTests(async (url) => {
    calls.push(url);
    const u = new URL(url);
    if (u.pathname !== '/player_api.php') return new Response('', { status: 404 });
    if (u.searchParams.get('password') !== 'p@ss w' || !auth) return Response.json({ user_info: { auth: 0 } });
    const action = u.searchParams.get('action');
    if (!action) return Response.json(OK);
    if (action === 'get_live_streams') return Response.json(LIVE);
    if (action === 'get_live_categories') return Response.json([{ category_id: '1', category_name: 'Notícias' }, { category_id: '2', category_name: 'Esportes' }, { category_id: '9', category_name: 'Vazia' }]);
    if (action === 'get_vod_streams') return Response.json(VOD);
    if (action === 'get_vod_categories') return Response.json([{ category_id: '5', category_name: 'Ação' }]);
    return Response.json([]);
  });
});
afterEach(() => {
  setResolverForTests();
  setIptvFetchForTests();
});

const form = (extra: Record<string, unknown> = {}) => ({ server: 'painel.example:8080', username: 'joao', password: 'p@ss w', ...extra });

describe('entrada do servidor', () => {
  test('aceita host puro, link com caminho, usuário na frente e link get.php; recusa o incompleto', () => {
    expect(parseXtreamLogin('painel.example:8080', 'u', 'p')).toEqual({ base: 'http://painel.example:8080', username: 'u', password: 'p' });
    expect(parseXtreamLogin('https://painel.example/c/', 'u', 'p')?.base).toBe('https://painel.example');
    expect(parseXtreamLogin('http://u:p%40x@painel.example', '', '')).toEqual({ base: 'http://painel.example', username: 'u', password: 'p@x' });
    expect(parseXtreamLogin('painel.example', '', 'p')).toBeNull();
    expect(parseXtreamLogin('', 'u', 'p')).toBeNull();
    expect(parseXtreamLogin('ftp://painel.example', 'u', 'p')).toBeNull();
    expect(xtreamFromListUrl('http://painel.example:80/get.php?username=u&password=p&type=m3u_plus&output=ts')).toEqual({ base: 'http://painel.example', username: 'u', password: 'p' });
    expect(xtreamFromListUrl('https://lists.example/br.m3u')).toBeNull();
  });
  test('stream ao vivo é sempre .m3u8 e credencial com caractere especial é codificada', () => {
    const login = { base: 'http://h:8080', username: 'a/b', password: 'p@ss w' };
    expect(streamUrl(login, 'live', '11', 'ts')).toBe('http://h:8080/live/a%2Fb/p%40ss%20w/11.m3u8');
    expect(streamUrl(login, 'vod', '21', 'MP4')).toBe('http://h:8080/movie/a%2Fb/p%40ss%20w/21.mp4');
  });
  test('status: auth 0, conta expirada e validade', () => {
    expect(() => parseStatus({ user_info: { auth: 0 } })).toThrow('não aceitos');
    expect(() => parseStatus({})).toThrow('não aceitos');
    expect(() => parseStatus({ user_info: { auth: 1, status: 'Expired' } })).toThrow('expirou');
    expect(parseStatus(OK)).toEqual({ active: true, expiresAt: '2030-01-01T00:00:00.000Z', maxConnections: 2, activeConnections: 0 });
  });
  test('lista M3U no padrão Xtream troca .ts e extensão ausente por .m3u8', () => {
    expect(preferHls('http://h:8080/live/u/p/123.ts')).toBe('http://h:8080/live/u/p/123.m3u8');
    expect(preferHls('http://h:8080/u/p/123')).toBe('http://h:8080/u/p/123.m3u8');
    expect(preferHls('http://h:8080/live/u/p/123.m3u8')).toBe('http://h:8080/live/u/p/123.m3u8');
    expect(preferHls('https://cdn.example/a/index.m3u8')).toBe('https://cdn.example/a/index.m3u8');
    expect(toItems([{ name: 'A', url: 'http://h:8080/live/u/p/1.ts', logo: null, group: null, tvgId: null, referrer: null, userAgent: null }])[0]?.fileRef).toBe('http://h:8080/live/u/p/1.m3u8');
  });
});

describe('handle', () => {
  test('vai e volta; lixo e categoria não numérica não passam', () => {
    const sel = { login: { base: 'http://h:8080', username: 'u', password: 'p' }, kind: 'vod' as const, categories: ['1', '2'] };
    expect(xtreamOfHandle(handleOfXtream(sel))).toEqual(sel);
    expect(xtreamOfHandle(handleOfXtream({ ...sel, categories: null }))?.categories).toBeNull();
    expect(xtreamOfHandle('xtream:%%%')).toBeNull();
    expect(xtreamOfHandle(`xtream:${Buffer.from(JSON.stringify({ b: 'file:///x', u: 'u', p: 'p', k: 'live', c: null })).toString('base64url')}`)).toBeNull();
    expect(xtreamOfHandle(`xtream:${Buffer.from(JSON.stringify({ b: 'http://h', u: 'u', p: 'p', k: 'live', c: ['1; drop'] })).toString('base64url')}`)?.categories).toBeNull();
  });
});

describe('source com servidor Xtream', () => {
  test('resolve confere o login e nomeia pelo host e pelo tipo; senha errada vira erro claro', async () => {
    const ok = await iptvSource.resolve(JSON.stringify(form()));
    expect(ok.name).toBe('painel.example · TV ao vivo');
    expect((await iptvSource.resolve(JSON.stringify(form({ kind: 'vod' })))).name).toBe('painel.example · Filmes');
    await expect(iptvSource.resolve(JSON.stringify(form({ password: 'errada' })))).rejects.toThrow('não aceitos');
    await expect(iptvSource.resolve(JSON.stringify({ server: 'x' }))).rejects.toThrow('servidor, o usuário e a senha');
    expect(iptvSource.link(ok.handle)).toBeNull();
  });
  test('lista só as categorias escolhidas, com a categoria na segunda linha e HLS ao vivo', async () => {
    const { handle } = await iptvSource.resolve(JSON.stringify(form({ categories: ['2'] })));
    const items = await iptvSource.list(handle);
    expect(items.map((i) => i.caption)).toEqual(['Canal Dois\nEsportes', 'Canal Três\nEsportes']);
    expect(items[0]?.fileRef).toBe('http://painel.example:8080/live/joao/p%40ss%20w/12.m3u8');
    const all = await iptvSource.list((await iptvSource.resolve(JSON.stringify(form()))).handle);
    expect(all).toHaveLength(3);
  });
  test('filmes: MKV fica de fora', async () => {
    const { handle } = await iptvSource.resolve(JSON.stringify(form({ kind: 'vod' })));
    expect((await iptvSource.list(handle)).map((i) => i.fileRef)).toEqual(['http://painel.example:8080/movie/joao/p%40ss%20w/21.mp4']);
  });
  test('link get.php do provedor vira servidor Xtream em vez de lista M3U', async () => {
    const r = await iptvSource.resolve('http://painel.example:8080/get.php?username=joao&password=p%40ss%20w&type=m3u_plus');
    expect(r.handle.startsWith('xtream:')).toBe(true);
  });
});

describe('POST /api/iptv/probe', () => {
  const app = new Hono().route('/api/iptv', iptvRoutes);
  const probe = (body: unknown) => app.request('/api/iptv/probe', { method: 'POST', headers: { 'content-type': 'application/json', Host: 'localhost' }, body: JSON.stringify(body) });
  test('devolve validade, conexões e categorias com contagem (categoria vazia some)', async () => {
    const res = await probe(form());
    expect(res.status).toBe(200);
    const body = (await res.json()) as { status: { expiresAt: string; maxConnections: number }; live: { total: number; categories: { id: string; name: string; count: number }[] }; vod: { total: number; unplayable: number } };
    expect(body.status).toMatchObject({ expiresAt: '2030-01-01T00:00:00.000Z', maxConnections: 2 });
    expect(body.live.categories).toEqual([
      { id: '1', name: 'Notícias', count: 1 },
      { id: '2', name: 'Esportes', count: 2 },
    ]);
    expect(body.live.total).toBe(3);
    expect(body.vod).toMatchObject({ total: 1, unplayable: 1 });
  });
  test('senha errada é 400 sem vazar a senha; campo faltando é 400; host interno não é consultado', async () => {
    const wrong = await probe(form({ password: 'errada' }));
    expect(wrong.status).toBe(400);
    expect(await wrong.text()).not.toContain('errada');
    expect((await probe({ server: 'x' })).status).toBe(400);
    setResolverForTests(async () => ['127.0.0.1']);
    calls = [];
    expect((await probe(form())).status).toBe(400);
    expect(calls).toHaveLength(0);
  });
});
