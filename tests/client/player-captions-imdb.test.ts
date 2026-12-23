import { setHostResolver } from '../../src/server/subtitles/load.ts';
// Nomes de teste resolvem para um IP público de documentação: nada sai para a rede.
setHostResolver(async () => ['203.0.113.10']);
import { afterEach, describe, expect, test } from 'bun:test';
import { subtitlesRoutes } from '../../src/server/routes/subtitles.ts';
import { canSearch } from '../../src/client/player/player-captions-model.ts';
import { searchCaptionOptions } from '../../src/client/player/player-captions-search.ts';

/**
 * Série da TVmaze (ou item de addon) sem chave da TMDB: a página já sabe o IMDb, mas a busca de legendas
 * não mandava esse id. O servidor só traduz `tmdbId` com chave, então respondia "não achamos o IMDb" e o
 * menu nunca listava legenda. Aqui o cliente real conversa com a rota real; só o addon de legendas é simulado.
 */

const originalFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = originalFetch;
});

const MANIFEST = { id: 'org.stremio.opensubtitlesv3', name: 'OpenSubtitles v3', resources: ['subtitles'], idPrefixes: ['tt'] };
const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

let counter = 0;
const freshImdbId = (): string => `tt${String(7_100_000 + counter++).padStart(7, '0')}`;

/** `/api/subtitles` vai para a rota real; o resto (o addon) devolve legendas para o id pedido. */
const wire = (asked: string[]): void => {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.startsWith('/api/subtitles')) return subtitlesRoutes.request(url.slice('/api/subtitles'.length) || '/');
    if (url.includes('/manifest.json')) return json(MANIFEST);
    if (url.includes('/subtitles/')) {
      asked.push(url);
      return json({ subtitles: [{ id: '9', url: 'https://subs5.strem.io/pt/download/9', lang: 'pob', subtitleFileName: 'ep.srt' }] });
    }
    return json({ error: 'inesperado' }, 404);
  }) as unknown as typeof fetch;
};

describe('legendas com o IMDb que a página já conhece', () => {
  test('episódio de série da TVmaze: o id vai para a busca e o menu lista a legenda', async () => {
    const asked: string[] = [];
    wire(asked);
    const imdbId = freshImdbId();
    const out = await searchCaptionOptions({ query: 'Piloto', imdbId, mediaType: 'tv', season: 1, episode: 2 });
    expect(out.state).toBe('done');
    expect(out.options.map((o) => o.label)).toEqual(['Português (BR)']);
    // O addon recebeu o episódio certo (id:temporada:episódio), não só o título.
    expect(asked.some((u) => u.includes(`/subtitles/series/${imdbId}%3A1%3A2`) || u.includes(`/subtitles/series/${imdbId}:1:2`))).toBe(true);
  });

  test('sem IMDb nem chave da TMDB continua dizendo o motivo, sem inventar legenda', async () => {
    wire([]);
    const out = await searchCaptionOptions({ query: 'Piloto', mediaType: 'tv', season: 1, episode: 2 });
    expect(out.state).toBe('disabled');
    expect(out.message).toContain('IMDb');
  });

  test('só o IMDb já basta para o menu oferecer a busca', () => {
    expect(canSearch({ imdbId: 'tt0944947' })).toBe(true);
  });
});
