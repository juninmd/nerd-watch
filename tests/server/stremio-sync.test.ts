import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { hoursOf } from '../../src/server/config/config.ts';
import { getDb, openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { setAddonFetch } from '../../src/server/providers/stremio/client.ts';
import { resetCommunityCacheForTests, setCommunityFetchForTests, toCommunityAddon } from '../../src/server/providers/stremio/community.ts';
import { discoverCommunityAddons, refreshInstalledAddons } from '../../src/server/providers/stremio/sync.ts';
import { deleteAddon, listAddons, saveAddon, STREMIO_ADDONS_MAX } from '../../src/server/repo/stremio-addons.ts';
import { setHostResolver } from '../../src/server/subtitles/load.ts';

const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const URL_A = 'https://a.example.com/manifest.json';
const manifestOf = (name: string, resources: unknown[] = ['stream']) => ({ id: `org.${name}`, name, version: '1.0.0', types: ['movie'], resources, catalogs: [] });

beforeEach(() => {
  resetDbForTests(openDb(':memory:'));
  setHostResolver(async () => ['93.184.216.34']);
});
afterEach(() => {
  setAddonFetch();
  setCommunityFetchForTests();
  resetCommunityCacheForTests();
  setHostResolver();
  resetDbForTests();
});

describe('refreshInstalledAddons', () => {
  test('guarda o manifest novo do addon e mantém o antigo quando ele falha', async () => {
    const db = await getDb();
    setAddonFetch(async () => json(manifestOf('Velho')));
    await refreshInstalledAddons(db); // nada instalado ainda
    saveAddon(db, { manifestUrl: URL_A, baseUrl: 'https://a.example.com', manifest: { ...manifestOf('Velho'), description: '', logo: null, background: null, idPrefixes: [], configurable: false, configurationRequired: false } as never });
    saveAddon(db, { manifestUrl: 'https://b.example.com/manifest.json', baseUrl: 'https://b.example.com', manifest: { ...manifestOf('B'), description: '', logo: null, background: null, idPrefixes: [], configurable: false, configurationRequired: false } as never });
    setAddonFetch(async (url) => (url === URL_A ? json({ ...manifestOf('Novo'), version: '2.0.0' }) : json({}, 500)));
    const logs: string[] = [];
    expect(await refreshInstalledAddons(db, (l) => logs.push(l))).toBe(1);
    const names = Object.fromEntries(listAddons(db).map((a) => [a.manifestUrl, a.manifest.name]));
    expect(names[URL_A]).toBe('Novo');
    expect(names['https://b.example.com/manifest.json']).toBe('B');
    expect(logs).toHaveLength(1);
    expect(logs[0]).not.toContain('/manifest.json');
  });
});

describe('discoverCommunityAddons', () => {
  const entry = (n: number) => ({ transportUrl: `https://d${n}.example.com/manifest.json`, manifest: { name: `Torrent ${n}`, resources: ['stream'] } });

  test('toCommunityAddon: escopo completo aceita stream/torrent, mas nunca config ou adulto', () => {
    expect(toCommunityAddon(entry(1))).toBeNull();
    expect(toCommunityAddon(entry(1), 'all')?.name).toBe('Torrent 1');
    expect(toCommunityAddon({ ...entry(2), manifest: { ...entry(2).manifest, behaviorHints: { configurationRequired: true } } }, 'all')).toBeNull();
    expect(toCommunityAddon({ ...entry(3), manifest: { ...entry(3).manifest, behaviorHints: { adult: true } } }, 'all')).toBeNull();
  });

  test('instala só nos espaços livres e não repete o instalado', async () => {
    const db = await getDb();
    setCommunityFetchForTests(async () => json(Array.from({ length: STREMIO_ADDONS_MAX + 5 }, (_v, i) => entry(i))));
    setAddonFetch(async (url) => json(manifestOf(new URL(url).host)));
    expect(await discoverCommunityAddons(db)).toBe(STREMIO_ADDONS_MAX);
    expect(listAddons(db)).toHaveLength(STREMIO_ADDONS_MAX);
    expect(await discoverCommunityAddons(db)).toBe(0);
  });
});

describe('addon removido pelo usuário', () => {
  const entry = { transportUrl: 'https://d.example.com/manifest.json', manifest: { name: 'Torrent', resources: ['stream'] } };

  test('não volta no ciclo automático, mas reinstalar à mão libera de novo', async () => {
    const db = await getDb();
    setCommunityFetchForTests(async () => json([entry]));
    setAddonFetch(async () => json(manifestOf('D')));
    expect(await discoverCommunityAddons(db)).toBe(1);
    expect(deleteAddon(db, listAddons(db)[0]?.id ?? '')).toBe(true);
    expect(await discoverCommunityAddons(db)).toBe(0);
    expect(listAddons(db)).toHaveLength(0);
    saveAddon(db, { manifestUrl: entry.transportUrl, baseUrl: 'https://d.example.com', manifest: manifestOf('D') as never });
    expect(listAddons(db)).toHaveLength(1);
    deleteAddon(db, listAddons(db)[0]?.id ?? '');
    saveAddon(db, { manifestUrl: entry.transportUrl, baseUrl: 'https://d.example.com', manifest: manifestOf('D') as never });
    expect(listAddons(db)).toHaveLength(1);
  });
});

describe('hoursOf', () => {
  test.each([
    [undefined, 6],
    ['', 6],
    ['0', 0],
    ['12', 12],
    ['999', 6],
    ['abc', 6],
  ])('%p → %p', (raw, expected) => expect(hoursOf(raw, 6)).toBe(expected));
});
