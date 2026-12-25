import { afterEach, describe, expect, test } from 'bun:test';
import { EventEmitter } from 'node:events';
import { config } from '../../src/server/config/config.ts';
import { openGenericTorrent, setTorrentClientForTests, stopTorrents } from '../../src/server/torrent/engine.ts';
import { listenOnIpv4WithoutIpv6 } from '../../src/server/torrent/client.ts';

/** Servidor TCP falso: `ipv6: false` imita o Bun num sistema sem IPv6, que só devolve o erro. */
class FakeServer extends EventEmitter {
  attempts: Array<{ port: number; host: string | undefined }> = [];
  constructor(private readonly works: (host: string | undefined) => boolean) {
    super();
  }
  listen(port: number, host?: string): void {
    this.attempts.push({ port, host });
    if (this.works(host)) this.emit('listening');
    else this.emit('error', new Error(`Failed to listen at ${host ?? '::'}`));
  }
}

const start = (works: (host: string | undefined) => boolean) => {
  const fatal: Error[] = [];
  const server = new FakeServer(works);
  const pool = { tcpServer: server, _onTCPError: (err: Error) => void fatal.push(err) };
  server.on('error', pool._onTCPError);
  listenOnIpv4WithoutIpv6({ _connPool: pool, torrentPort: 6881 });
  server.listen(6881);
  return { server, fatal };
};

describe('motor P2P de verdade', () => {
  test('abre a porta neste sistema sem derrubar o processo', async () => {
    // Em processo separado: a falha que isto pega é um panic do Bun, que levaria os outros testes junto.
    const script = `
      import { createTorrentClient } from './src/server/torrent/client.ts';
      const client = createTorrentClient({ dht: false, tracker: false, lsd: false });
      client.on('error', (err) => { console.log('erro: ' + err.message); process.exit(1); });
      client.on('listening', () => setTimeout(() => { console.log('de pé'); process.exit(0); }, 200));
    `;
    const proc = Bun.spawn([process.execPath, '-e', script], { cwd: `${import.meta.dir}/../..`, stdout: 'pipe', stderr: 'ignore' });
    expect(await new Response(proc.stdout).text()).toContain('de pé');
    expect(await proc.exited).toBe(0);
  }, 15_000);
});

describe('porta do torrent sem IPv6', () => {
  test('sem IPv6 tenta de novo em IPv4, na mesma porta, e o motor continua de pé', () => {
    const { server, fatal } = start((host) => host === '0.0.0.0');
    expect(server.attempts).toEqual([
      { port: 6881, host: undefined },
      { port: 6881, host: '0.0.0.0' },
    ]);
    expect(fatal).toEqual([]);
  });

  test('sem IPv4 também, o erro chega ao WebTorrent e não vira laço', () => {
    const { server, fatal } = start(() => false);
    expect(server.attempts).toHaveLength(2);
    expect(fatal).toHaveLength(1);
  });

  test('com IPv6 nada muda, e um erro posterior segue o tratamento normal', () => {
    const { server, fatal } = start(() => true);
    server.emit('error', new Error('caiu depois'));
    expect(server.attempts).toHaveLength(1);
    expect(fatal.map((e) => e.message)).toEqual(['caiu depois']);
  });
});

describe('motor que cai durante a abertura', () => {
  const enabled = config.torrent.enabled;
  afterEach(() => {
    (config.torrent as { enabled: boolean }).enabled = enabled;
    setTorrentClientForTests(null);
    stopTorrents();
  });

  test('avisa na hora em vez de esperar o timeout e culpar os peers', async () => {
    (config.torrent as { enabled: boolean }).enabled = true;
    class DyingTorrent extends EventEmitter {
      infoHash = 'd4'.repeat(20);
      destroy(): void {}
    }
    setTorrentClientForTests(() => ({
      destroyed: false,
      add: () => {
        const t = new DyingTorrent();
        setTimeout(() => t.emit('close'), 0);
        return t;
      },
      destroy() {},
    }));
    const outcome = await Promise.race([
      openGenericTorrent('d4'.repeat(20), `magnet:?xt=urn:btih:${'d4'.repeat(20)}`).then(
        () => 'abriu',
        (err: Error) => err.message,
      ),
      Bun.sleep(1000).then(() => 'ainda esperando'),
    ]);
    expect(outcome).toContain('motor P2P caiu');
  });
});
