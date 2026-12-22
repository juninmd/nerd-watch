import { afterEach, describe, expect, test } from 'bun:test';
import { torrentRoutes } from '../../src/server/routes/torrent.ts';
import { openP2pVideo, setTorrentClientForTests, stopTorrents } from '../../src/server/torrent/engine.ts';

/**
 * Prova o caminho que o player usa: abrir um stream MP4 de addon, escolher o arquivo e servir
 * `Range` com 206 pelo endpoint real. O torrent é falso para não depender de swarm; o HTTP, o
 * Range e a leitura de bytes são os de produção.
 */

const HASH = 'dd8255ecdc7ca55fb0bbf81323d87062db1f6d1c';
const FILE = 'The.King.of.Queens.S02E22.Soft.Touch.mp4';
const BYTES = Uint8Array.from({ length: 100 }, (_, i) => i);

const fakeClient = () => {
  const file = {
    name: FILE,
    path: FILE,
    length: BYTES.length,
    select: () => undefined,
    deselect: () => undefined,
    async *[Symbol.asyncIterator]({ start = 0, end = BYTES.length - 1 }: { start?: number; end?: number } = {}) {
      for (let at = start; at <= end && at < BYTES.length; at += 1) yield BYTES.subarray(at, at + 1);
    },
  };
  const torrent = {
    infoHash: HASH,
    name: 'The King of Queens S02E22',
    length: BYTES.length,
    files: [file],
    destroyed: false,
    numPeers: 1,
    downloadSpeed: 0,
    downloaded: 0,
    once(event: string, cb: () => void) {
      if (event === 'ready') queueMicrotask(cb);
      return this;
    },
    on() {
      return this;
    },
    destroy() {
      this.destroyed = true;
    },
  };
  return { add: () => torrent, destroy() {}, on() {} };
};

afterEach(() => {
  stopTorrents();
  setTorrentClientForTests(null);
});

describe('GET /api/torrent/:infoHash/stream/:fileIndex (MP4 de addon)', () => {
  test('abre o torrent e responde 206 com Content-Range e os bytes pedidos', async () => {
    setTorrentClientForTests(fakeClient as never);
    const opened = await openP2pVideo(HASH, `magnet:?xt=urn:btih:${HASH}`);
    expect(opened.selected.name).toBe(FILE);
    expect(opened.streamUrl).toBe(`/api/torrent/${HASH}/stream/0`);

    const res = await torrentRoutes.request(`/${HASH}/stream/0`, { headers: { Range: 'bytes=0-3' } });
    expect(res.status).toBe(206);
    expect(res.headers.get('Content-Range')).toBe(`bytes 0-3/${BYTES.length}`);
    expect(res.headers.get('Content-Type')).toBe('video/mp4');
    expect([...new Uint8Array(await res.arrayBuffer())]).toEqual([0, 1, 2, 3]);
  });
});
