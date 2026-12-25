import { afterAll, beforeEach, expect, test } from 'bun:test';
import { EventEmitter } from 'node:events';
import { config } from '../../src/server/config/config.ts';
import { openGenericTorrent, setTorrentClientForTests, stopTorrents } from '../../src/server/torrent/engine.ts';

/**
 * WebTorrent se autodestrói num erro de rede do client (porta TCP, DHT). Sem recriar, todo torrent
 * seguinte falha com "client is destroyed" até reiniciar o servidor: nenhuma fonte P2P toca mais.
 */

const H = 'c3'.repeat(20);
const MAGNET = `magnet:?xt=urn:btih:${H}`;

class FakeTorrent extends EventEmitter {
  destroyed = false;
  infoHash = H;
  name = 'ep';
  files = [{ name: 'ep.mp4', path: 'ep.mp4', length: 10, progress: 0 }];
  length = 10;
  announce: string[] = [];
  urlList: string[] = [];
  destroy(): void {
    this.destroyed = true;
  }
}

class FakeClient extends EventEmitter {
  destroyed = false;
  torrents: FakeTorrent[] = [];
  add(): FakeTorrent {
    if (this.destroyed) throw new Error('client is destroyed');
    const t = new FakeTorrent();
    this.torrents.push(t);
    setTimeout(() => t.emit('ready'), 0);
    return t;
  }
  destroy(): void {
    this.destroyed = true;
  }
}

const clients: FakeClient[] = [];
const originalEnabled = config.torrent.enabled;

beforeEach(() => {
  stopTorrents();
  clients.length = 0;
  (config.torrent as { enabled: boolean }).enabled = true;
  setTorrentClientForTests(() => {
    const c = new FakeClient();
    clients.push(c);
    return c;
  });
});

afterAll(() => {
  (config.torrent as { enabled: boolean }).enabled = originalEnabled;
  setTorrentClientForTests(null);
  stopTorrents();
});

test('a client destroyed by a network error is replaced, so the next torrent still opens', async () => {
  await openGenericTorrent(H, MAGNET);
  // Como o webtorrent faz num erro de listen/DHT: destrói os torrents e marca o client.
  const first = clients[0] as FakeClient;
  for (const t of first.torrents) t.destroy();
  first.destroyed = true;

  const info = await openGenericTorrent(H, MAGNET);
  expect(info.infoHash).toBe(H);
  expect(clients).toHaveLength(2);
});
