import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { hoursOf } from '../../src/server/config/config.ts';
import { getDb, openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { setAddonFetch } from '../../src/server/providers/stremio/client.ts';
import { refreshInstalledAddons } from '../../src/server/providers/stremio/sync.ts';
import { listAddons, saveAddon } from '../../src/server/repo/stremio-addons.ts';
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
