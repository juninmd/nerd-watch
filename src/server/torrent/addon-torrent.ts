import { buildMagnet, cleanName, parseInfoHash, safeTrackers } from './magnet.ts';

/**
 * Ponte entre o protocolo de addons e o engine: um stream que traz `infoHash` + `sources`
 * (o formato que os addons de torrent publicam) vira o mesmo magnet canônico que a fonte
 * "Torrent" já usa. Tudo aqui é função pura — sem rede, sem disco.
 *
 * Por que normalizar em vez de repassar o objeto do addon: o `infoHash` e os trackers vêm de
 * terceiros. Passar por `parseInfoHash` (40 hex) e `safeTrackers` (protocolo de tracker, nunca
 * host local) garante que o engine só recebe um magnet que ele já aceitaria de um link colado.
 */

export interface AddonTorrentRef {
  /** Infohash v1 normalizado em 40 hex minúsculos. */
  infoHash: string;
  /** Nome para exibir antes da metadata chegar. Vazio quando o addon não manda um. */
  name: string;
  /** Trackers já validados/filtrados (`dht:` e outros esquemas ficam de fora: o engine usa DHT sozinho). */
  trackers: string[];
}

/**
 * `sources` do addon embrulha o tracker em `tracker:` e o DHT em `dht:`. Só o tracker vira `tr=`;
 * o resto é descartado — um `dht:`/`ws:` não é tracker e não deve virar parâmetro do magnet.
 */
export const trackersFromSources = (sources: readonly string[]): string[] =>
  safeTrackers(
    sources
      .filter((source) => /^tracker:/i.test(source))
      .map((source) => source.slice('tracker:'.length).trim()),
  );

/** `null` quando o addon mandou um infohash inválido: quem chama lista o stream como não tocável. */
export const addonTorrentRef = (raw: { infoHash?: unknown; sources?: unknown; name?: unknown }): AddonTorrentRef | null => {
  const infoHash = typeof raw.infoHash === 'string' ? parseInfoHash(raw.infoHash.trim()) : null;
  if (!infoHash) return null;
  const sources = Array.isArray(raw.sources) ? raw.sources.filter((source): source is string => typeof source === 'string') : [];
  return {
    infoHash,
    name: cleanName(typeof raw.name === 'string' ? raw.name : ''),
    trackers: trackersFromSources(sources),
  };
};

/**
 * Trackers públicos de reserva. Muitos addons publicam o stream só com `dht:` (o Torrentio faz
 * isso em releases antigos) e o motor fica dependente de DHT, que não acha peers atrás de
 * NAT/firewall que bloqueia UDP. Anexar trackers públicos conhecidos destrava a metadata nesses
 * casos; eles passam pelo mesmo `safeTrackers` (sem loopback/LAN) e só entram quando o addon não
 * deu nenhum — tracker do addon continua tendo prioridade.
 */
export const FALLBACK_TRACKERS: readonly string[] = [
  'udp://tracker.opentrackr.org:1337/announce',
  'udp://open.demonii.com:1337/announce',
  'udp://tracker.openbittorrent.com:80',
  'udp://exodus.desync.com:6969',
  'udp://tracker.torrent.eu.org:451/announce',
];

export const addonMagnet = (ref: AddonTorrentRef): string =>
  buildMagnet(ref.trackers.length > 0 ? ref : { ...ref, trackers: safeTrackers(FALLBACK_TRACKERS) });
