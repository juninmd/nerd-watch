import { afterEach, describe, expect, test } from 'bun:test';
import { setCommunityFetchForTests, toCommunityAddon } from '../../src/server/providers/stremio/community.ts';
import { stremioRoutes } from '../../src/server/routes/stremio.ts';

afterEach(() => setCommunityFetchForTests());

const entry = (manifest: Record<string, unknown>, transportUrl = 'https://addon.example.com/manifest.json') => ({ transportUrl, manifest });

describe('toCommunityAddon', () => {
  test('aceita catálogo e legenda, ordena os recursos úteis e normaliza o link', () => {
    const addon = toCommunityAddon(
      entry({ name: 'Natal', description: ' Filmes\n de Natal ', resources: ['catalog', { name: 'meta' }, 'stream'], catalogs: [{}, {}], logo: 'https://x.example/l.png' }),
    );
    expect(addon).toMatchObject({ name: 'Natal', description: 'Filmes de Natal', resources: ['catalog', 'meta'], catalogs: 2, manifestUrl: 'https://addon.example.com/manifest.json' });
  });

  test.each([
    ['exige configuração', { name: 'A', resources: ['catalog'], behaviorHints: { configurationRequired: true } }],
    ['é só stream', { name: 'B', resources: ['stream'] }],
    ['é torrent', { name: 'Torrent Catalogs', resources: ['catalog'] }],
    ['cita debrid na descrição', { name: 'C', description: 'Debrid status', resources: ['catalog'] }],
    ['é adulto', { name: 'D', resources: ['catalog'], behaviorHints: { adult: true } }],
  ])('descarta o addon que %s', (_why, manifest) => {
    expect(toCommunityAddon(entry(manifest))).toBeNull();
  });

  test('descarta link que não é https público', () => {
    expect(toCommunityAddon(entry({ name: 'E', resources: ['catalog'] }, 'http://127.0.0.1/manifest.json'))).toBeNull();
  });
});

describe('GET /api/stremio/community', () => {
  test('lista deduplicada, com catálogos primeiro', async () => {
    setCommunityFetchForTests(async () =>
      new Response(
        JSON.stringify([
          entry({ name: 'Legendas', resources: ['subtitles'] }, 'https://subs.example.com/manifest.json'),
          entry({ name: 'Cat', resources: ['catalog'], catalogs: [{}] }, 'https://cat.example.com/manifest.json'),
          entry({ name: 'Cat', resources: ['catalog'], catalogs: [{}] }, 'https://cat.example.com/manifest.json'),
        ]),
        { status: 200 },
      ),
    );
    const res = await stremioRoutes.request('/community');
    expect(res.status).toBe(200);
    expect((await res.json()).addons.map((a: { name: string }) => a.name)).toEqual(['Cat', 'Legendas']);
  });
});
