import type { Server } from 'node:net';
import WebTorrent from 'webtorrent';

interface PoolLike {
  tcpServer: Server;
  _onTCPError: (err: Error) => void;
}

/**
 * O Node cai de `::` para `0.0.0.0` quando o sistema não tem IPv6; o Bun só devolve o erro, e o WebTorrent se
 * autodestrói com ele: sem IPv6, nenhum torrent abre. A primeira falha vira uma nova tentativa em IPv4 (mesma
 * porta pedida); a segunda segue para o tratamento normal do WebTorrent.
 */
export const listenOnIpv4WithoutIpv6 = (client: object): void => {
  const pool = (client as { _connPool?: PoolLike | null })._connPool;
  if (!pool?.tcpServer) return;
  const { tcpServer, _onTCPError: giveUp } = pool;
  const port = (client as { torrentPort?: number }).torrentPort ?? 0;
  const retryOnIpv4 = () => {
    tcpServer.on('error', giveUp);
    tcpServer.listen(port, '0.0.0.0');
  };
  tcpServer.removeListener('error', giveUp);
  tcpServer.once('error', retryOnIpv4);
  tcpServer.once('listening', () => {
    // Já escutando, um erro posterior não é falta de IPv6: volta ao tratamento normal.
    if (!tcpServer.listeners('error').includes(retryOnIpv4)) return;
    tcpServer.removeListener('error', retryOnIpv4);
    tcpServer.on('error', giveUp);
  });
};

type ClientOptions = ConstructorParameters<typeof WebTorrent>[0];

/**
 * Cria o motor P2P de um jeito que sobe em qualquer sistema. O uTP usa um módulo nativo que chama a libuv, e o Bun só
 * a tem no Windows: no Linux e no macOS abrir a porta uTP derruba o processo inteiro. Fora do Windows fica só o TCP.
 */
export const createTorrentClient = (options: ClientOptions = {}): InstanceType<typeof WebTorrent> => {
  const client = new WebTorrent({ ...options, utp: process.platform === 'win32' });
  listenOnIpv4WithoutIpv6(client);
  return client;
};
