import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'bun:test';
import { EventEmitter } from 'node:events';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { removeTempDir } from '../helpers/temp-db.ts';
import { config } from '../../src/server/config/config.ts';
import { openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { setAddonFetch } from '../../src/server/providers/stremio/client.ts';
import { stremioRoutes } from '../../src/server/routes/stremio.ts';
import { setHostResolver } from '../../src/server/subtitles/load.ts';
import { setTorrentClientForTests, stopTorrents } from '../../src/server/torrent/engine.ts';
import { torrentRoutes } from '../../src/server/routes/torrent.ts';

/**
 * Stream de addon em torrent, ponta a ponta no servidor: o addon é falso (sem rede) e o WebTorrent
 * também (sem peer, sem disco). O que se prova é a fronteira: o infohash/trackers vêm do addon e não
 * do cliente, o `fileIdx` do addon escolhe o arquivo e os erros saem como 400/501/422.
 */

const HASH = 'd4'.repeat(20);
const MANIFEST_URL = 'https://addon.example.com/manifest.json';
const BASE = 'https://addon.example.com';
const STREAM_URL = `${BASE}/stream/series/tt1%3A1%3A1.json`;

const manifest = {
  id: 'org.example.brazil',
  name: 'Addon P2P de teste',
  version: '0.0.1',
  types: ['series'],
  resources: [{ name: 'stream', types: ['series'], idPrefixes: ['tt'] }],
  catalogs: [],
  behaviorHints: { p2p: true },
};

const json = (body: unknown, status = 200): Response => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

type FileSpec = { path: string; length: number; bytes?: Uint8Array };
const specs = new Map<string, FileSpec[]>();
const added: string[] = [];
/** Nomes dos arquivos na fila de download, como o webtorrent os vê. */
const downloading = new Set<string>();

const fakeFile = ({ path, length, bytes }: FileSpec) => ({
  name: path.split('/').pop() ?? path,
  path,
  length,
  progress: 0,
  select: () => void downloading.add(path),
  deselect: () => void downloading.delete(path),
  async *[Symbol.asyncIterator]() {
    yield bytes ?? new Uint8Array(0);
  },
});

class FakeTorrent extends EventEmitter {
  destroyed = false;
  numPeers = 0;
  downloaded = 0;
  downloadSpeed = 0;
  infoHash = '';
  name = '';
  length = 0;
  files: ReturnType<typeof fakeFile>[] = [];
  destroy(): void {
    this.destroyed = true;
  }
}

class FakeClient extends EventEmitter {
  add(torrentId: string | Uint8Array): FakeTorrent {
    added.push(String(torrentId));
    const torrent = new FakeTorrent();
    setTimeout(() => {
      const infoHash = /xt=urn:btih:([0-9a-f]{40})/.exec(String(torrentId))?.[1] ?? '';
      const files = specs.get(infoHash) ?? [];
      torrent.infoHash = infoHash;
      torrent.name = 'Filme 1080p';
      torrent.files = files.map(fakeFile);
      torrent.length = files.reduce((total, file) => total + file.length, 0);
      torrent.emit('ready');
    }, 0);
    return torrent;
  }
  destroy(): void {}
}

const originalEnabled = config.torrent.enabled;
const setTorrentEnabled = (value: boolean) => {
  (config.torrent as { enabled: boolean }).enabled = value;
};

const serveStreams = (streams: unknown[]) => {
  setAddonFetch(async (url) => {
    if (url === MANIFEST_URL) return json(manifest);
    if (url === STREAM_URL) return json({ streams });
    return json({}, 404);
  });
};

const install = async (): Promise<string> => {
  const res = await stremioRoutes.request('/addons', { method: 'POST', body: JSON.stringify({ url: MANIFEST_URL }), headers: { 'content-type': 'application/json' } });
  return (await res.json()).id as string;
};

const open = (addonId: string, index: number, fileIndex?: number) =>
  stremioRoutes.request(`/addons/${addonId}/streams/series/${encodeURIComponent('tt1:1:1')}/${index}/open${fileIndex === undefined ? '' : `?fileIndex=${fileIndex}`}`, {
    method: 'POST',
  });

const torrentStream = {
  name: 'Brazuca',
  title: 'Filme 1080p Dublado',
  infoHash: HASH,
  fileIdx: 1,
  sources: ['tracker:udp://tracker.example.org:1337/announce', 'dht:xyz'],
  behaviorHints: { filename: 'Filme.1080p.mp4' },
};

beforeAll(() => {
  setTorrentClientForTests(() => new FakeClient());
});

afterAll(() => {
  setTorrentClientForTests(null);
  stopTorrents();
});

beforeEach(() => {
  stopTorrents();
  added.length = 0;
  downloading.clear();
  specs.clear();
  // Um arquivo não-vídeo no índice 0: o `fileIdx` do addon aponta para o 1, e trocar de arquivo é o caso do 400.
  specs.set(HASH, [
    { path: 'capa.jpg', length: 4_000 },
    { path: 'Filme.1080p.mp4', length: 12_000_000 },
  ]);
  resetDbForTests(openDb(':memory:'));
  setHostResolver(async () => ['93.184.216.34']);
  setTorrentEnabled(originalEnabled);
});

afterEach(() => {
  setAddonFetch();
  setHostResolver();
  resetDbForTests();
  setTorrentEnabled(originalEnabled);
});

describe('streams de torrent do addon', () => {
  test('expõe infohash e nome do arquivo, sem os trackers', async () => {
    serveStreams([torrentStream]);
    const addonId = await install();
    const res = await stremioRoutes.request(`/addons/${addonId}/streams/series/${encodeURIComponent('tt1:1:1')}`);
    const text = await res.text();
    expect(text).not.toContain('tracker.example.org');
    expect(JSON.parse(text).streams).toEqual([
      {
        kind: 'torrent',
        title: 'Brazuca · Filme 1080p Dublado',
        name: 'Brazuca',
        description: 'Filme 1080p Dublado',
        url: null,
        infoHash: HASH,
        fileIdx: 1,
        filename: 'Filme.1080p.mp4',
        videoSize: null,
        notWebReady: false,
        bingeGroup: null,
        countryWhitelist: [],
        subtitleLangs: [],
        subtitles: [],
        trackerCount: 1,
      },
    ]);
  });

  test('infohash inválido não vira stream de torrent', async () => {
    serveStreams([{ title: 'quebrado', infoHash: 'abc' }, { title: 'sem hash', url: 'https://cdn.example.com/v.mp4' }]);
    const addonId = await install();
    const { streams } = await (await stremioRoutes.request(`/addons/${addonId}/streams/series/${encodeURIComponent('tt1:1:1')}`)).json();
    expect(streams.map((s: { kind: string }) => s.kind)).toEqual(['url']);
  });

  test('a lista de streams do título entrega type/contentId/index, sem trackers, e abre o torrent certo', async () => {
    const titleStream = `${BASE}/stream/series/tt1234567%3A1%3A1.json`;
    setAddonFetch(async (url) => {
      if (url === MANIFEST_URL) return json(manifest);
      if (url === titleStream) return json({ streams: [{ title: 'direto', url: 'https://cdn.example.com/e.mp4' }, torrentStream] });
      return json({}, 404);
    });
    await install();

    const text = await (await stremioRoutes.request('/streams?mediaType=tv&imdbId=tt1234567&season=1&episode=1')).text();
    // Trackers podem carregar passkey: o DTO do título também os deixa no servidor.
    expect(text).not.toContain('tracker.example.org');
    const group = JSON.parse(text).addons[0];
    expect(group).toMatchObject({ type: 'series', contentId: 'tt1234567:1:1' });
    expect(group.streams.map((s: { index: number; kind: string }) => [s.index, s.kind])).toEqual([
      [0, 'url'],
      [1, 'torrent'],
    ]);

    const opened = await stremioRoutes.request(`/addons/${group.addonId}/streams/series/${encodeURIComponent(group.contentId)}/${group.streams[1].index}/open`, {
      method: 'POST',
    });
    expect(opened.status).toBe(200);
    // O `fileIdx` do addon (1) escolhe o arquivo do pack; o caso de fileIdx errado tem teste próprio.
    expect(await opened.json()).toMatchObject({ infoHash: HASH, selected: { index: 1 } });
  });
});

describe('POST .../streams/:type/:id/:index/open', () => {
  test('abre o torrent no engine e usa o fileIdx do addon', async () => {
    serveStreams([torrentStream]);
    const addonId = await install();
    const res = await open(addonId, 0);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ infoHash: HASH, selected: { index: 1, name: 'Filme.1080p.mp4' } });
    expect(body.streamUrl).toBe(`/api/torrent/${HASH}/stream/1`);
    // O engine só recebeu o magnet normalizado: infohash + tracker, sem o `dht:` do addon.
    expect(added[0]).toContain(`magnet:?xt=urn:btih:${HASH}`);
    expect(added[0]).toContain('tr=udp%3A%2F%2Ftracker.example.org%3A1337%2Fannounce');
    expect(added[0]).not.toContain('dht');
  });

  test('sem escolha do usuário, usa o fileIdx do addon em vez do heurístico', async () => {
    // Dois vídeos: o heurístico pegaria o menor; o addon aponta o segundo arquivo.
    specs.set(HASH, [
      { path: 'ep1.mp4', length: 12_000_000 },
      { path: 'ep2.mp4', length: 12_000_001 },
    ]);
    serveStreams([torrentStream]);
    const addonId = await install();
    const body = await (await open(addonId, 0)).json();
    expect(body).toMatchObject({ infoHash: HASH, selected: { index: 1, name: 'ep2.mp4' } });
  });

  test('fileIdx do addon que não é vídeo cai no heurístico em vez de falhar', async () => {
    serveStreams([{ ...torrentStream, fileIdx: 0 }]);
    const addonId = await install();
    const res = await open(addonId, 0);
    expect(res.status).toBe(200);
    expect((await res.json()).selected).toMatchObject({ index: 1 });
    // O retry reusa o handle: não adiciona um segundo torrent no engine.
    expect(added).toHaveLength(1);
  });

  test('troca de arquivo reusa o torrent aberto e recusa índice que não é vídeo', async () => {
    serveStreams([torrentStream]);
    const addonId = await install();
    expect((await open(addonId, 0)).status).toBe(200);
    expect((await open(addonId, 0, 1)).status).toBe(200);
    expect(added).toHaveLength(1);
    const bad = await open(addonId, 0, 0);
    expect(bad.status).toBe(400);
    expect((await bad.json()).error).toContain('não é um vídeo tocável');
  });

  test('só o arquivo escolhido baixa, e trocar de arquivo solta o anterior', async () => {
    specs.set(HASH, [
      { path: 'ep1.mp4', length: 12_000_000 },
      { path: 'ep2.mp4', length: 12_000_001 },
      { path: 'extras.mkv', length: 900_000_000 },
    ]);
    serveStreams([torrentStream]);
    const addonId = await install();
    await open(addonId, 0, 0);
    expect([...downloading]).toEqual(['ep1.mp4']);
    await open(addonId, 0, 1);
    expect([...downloading]).toEqual(['ep2.mp4']);
  });

  test('índice fora da lista, stream que não é torrent e índice inválido são 400', async () => {
    serveStreams([torrentStream, { title: 'direto', url: 'https://cdn.example.com/v.mp4' }]);
    const addonId = await install();
    expect((await open(addonId, 9)).status).toBe(400);
    expect((await open(addonId, 1)).status).toBe(400);
    expect((await open(addonId, 0, 999)).status).toBe(400);
    expect((await stremioRoutes.request(`/addons/${addonId}/streams/series/x/abc/open`, { method: 'POST' })).status).toBe(400);
  });

  test('P2P desligado é 501 e não chega ao engine', async () => {
    serveStreams([torrentStream]);
    const addonId = await install();
    setTorrentEnabled(false);
    expect((await open(addonId, 0)).status).toBe(501);
    expect(added).toHaveLength(0);
  });

  test('addon fora do ar na hora de abrir é 502', async () => {
    serveStreams([torrentStream]);
    const addonId = await install();
    setAddonFetch(async () => json({}, 500));
    expect((await open(addonId, 0)).status).toBe(502);
  });
});

describe('pack de temporada sem fileIdx', () => {
  /** Pack com o E01 menor que o E02: o heurístico padrão pegaria o E01, então o acerto do E02 prova a busca. */
  const pack = () => {
    specs.set(HASH, [
      { path: 'Show.S01E01.1080p.mp4', length: 8_000_000 },
      { path: 'Show.S01E02.1080p.mp4', length: 12_000_000 },
      { path: 'Show.S01E02.srt', length: 4_000 },
    ]);
  };
  const serveAnyStreams = (streams: unknown[]) =>
    setAddonFetch(async (url) => {
      if (url === MANIFEST_URL) return json(manifest);
      if (url.includes('/stream/series/')) return json({ streams });
      return json({}, 404);
    });
  const openEpisode = (addonId: string, itemId: string, query = '') =>
    stremioRoutes.request(`/addons/${addonId}/streams/series/${encodeURIComponent(itemId)}/0/open${query}`, { method: 'POST' });

  test('o nome do arquivo (S01E02) escolhe o episódio certo do pack', async () => {
    pack();
    // Sem `fileIdx` no stream: sobra só o id do protocolo (`tt1:1:2`) e o nome dos arquivos.
    serveAnyStreams([{ ...torrentStream, fileIdx: null, behaviorHints: { filename: 'Show.S01E02.1080p.mkv' } }]);
    const addonId = await install();
    const res = await openEpisode(addonId, 'tt1:1:2');
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ infoHash: HASH, selected: { index: 1, name: 'Show.S01E02.1080p.mp4' } });
  });

  test('sem episódio no id (ou sem casar nome) continua no heurístico padrão', async () => {
    pack();
    serveAnyStreams([{ ...torrentStream, fileIdx: null }]);
    const addonId = await install();
    const res = await openEpisode(addonId, 'tt1');
    expect(res.status).toBe(200);
    expect((await res.json()).selected).toMatchObject({ index: 0, name: 'Show.S01E01.1080p.mp4' });
  });

  test('fileIndex explícito do usuário vence a busca por episódio', async () => {
    pack();
    serveAnyStreams([{ ...torrentStream, fileIdx: null }]);
    const addonId = await install();
    const res = await openEpisode(addonId, 'tt1:1:2', '?fileIndex=0');
    expect(res.status).toBe(200);
    expect((await res.json()).selected).toMatchObject({ index: 0 });
  });
});

// Addon de torrent publica quase só `.mkv`; com ffmpeg o servidor converte ao vivo em vez de responder 422.
describe.skipIf(!Bun.which('ffmpeg'))('mkv de addon (conversão ao vivo)', () => {
  test('pack só de mkv abre e aponta para a rota de conversão', async () => {
    specs.set(HASH, [
      { path: 'Show.S02E21.1080p.x265.mkv', length: 800_000_000 },
      { path: 'Show.S02E22.1080p.x265.mkv', length: 700_000_000 },
    ]);
    serveStreams([{ ...torrentStream, fileIdx: 1, behaviorHints: { filename: 'Show.S02E22.1080p.x265.mkv' } }]);
    const addonId = await install();
    const res = await open(addonId, 0);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.selected).toMatchObject({ index: 1, convert: true });
    expect(body.streamUrl).toBe(`/api/torrent/${HASH}/live/1`);
  });

  test('a rota live devolve MP4 H.264 convertido do mkv que o torrent entrega', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'nw-live-'));
    const src = `${dir}/in.mkv`;
    await Bun.$`ffmpeg -v error -f lavfi -i testsrc=duration=1:size=160x120:rate=10 -c:v libx265 ${src}`.quiet();
    const bytes = new Uint8Array(await Bun.file(src).arrayBuffer());
    specs.set(HASH, [{ path: 'Show.S01E01.mkv', length: bytes.length, bytes }]);
    serveStreams([{ ...torrentStream, fileIdx: 0 }]);
    const addonId = await install();
    const opened = await (await open(addonId, 0)).json();

    const res = await torrentRoutes.request(opened.streamUrl.replace('/api/torrent', ''));
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('video/mp4');
    const out = new Uint8Array(await res.arrayBuffer());
    await Bun.write(`${dir}/out.mp4`, out);
    const codec = (await Bun.$`ffprobe -v error -select_streams v:0 -show_entries stream=codec_name -of csv=p=0 ${dir}/out.mp4`.text()).trim();
    expect(codec).toBe('h264');
    removeTempDir(dir);
  });

  test('live de arquivo que não está aberto é 404', async () => {
    expect((await torrentRoutes.request(`/${HASH}/live/0`)).status).toBe(404);
  });
});
