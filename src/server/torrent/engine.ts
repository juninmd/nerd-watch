import { mkdirSync } from 'node:fs';
import parseTorrent from 'parse-torrent';
import type WebTorrent from 'webtorrent';
import { config, torrentEnabled } from '../config/config.ts';
import { isPlayableVideo } from '../media/playable.ts';
import { createTorrentClient } from './client.ts';
import { isSafeTorrentPath } from './magnet.ts';
import { type EpisodeHint, episodeFileIndex } from './episode-file.ts';
import { rankVideoFiles, resolveVideoIndex, type TorrentFileLike, type VideoCandidate } from './select.ts';

/**
 * Engine de torrent P2P em processo, escopado ao acervo de domínio público da Internet Archive.
 *
 * Decisões de escopo que valem registro:
 *
 * 1. **A URL do .torrent nunca vem do cliente.** Ela é derivada do `identifier` do item, que passa
 *    por uma allowlist de caracteres. Não existe endpoint que aceite magnet/.torrent arbitrário —
 *    é isso que separa "streaming do acervo livre" de um indexador de catálogo comercial.
 * 2. **O .torrent é validado ANTES de entrar no engine.** Ele é dado remoto e traz trackers e web
 *    seeds que o webtorrent contata sozinho, começando já na construção do Torrent. Por isso nós
 *    baixamos e parseamos o arquivo e conferimos os hosts antes de chamar `add()` — se só
 *    conferíssemos depois, a requisição para o host de terceiro já teria saído (ver
 *    `assertArchiveOnlySources`).
 * 3. **Sem semear após uso.** O torrent é destruído por ociosidade (ver `sweepIdleTorrents`) e o
 *    store é apagado junto, então nada continua em background nem acumula disco.
 */

const IDENTIFIER_RE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,99}$/;
const ARCHIVE_HOST = 'https://archive.org';
const ARCHIVE_HOST_RE = /(^|\.)archive\.org$/i;
/** `.torrent` da Archive gira em torno de 1 MB; o teto evita baixar algo absurdo de um item estranho. */
const MAX_TORRENT_BYTES = 16 * 1024 * 1024;
/**
 * Orçamento próprio para baixar o `.torrent`, separado de `metadataTimeoutMs`: são duas esperas
 * distintas (buscar o arquivo, depois achar peers) e somar as duas faria um `POST /open` levar
 * ~90s no pior caso.
 */
const TORRENT_FETCH_TIMEOUT_MS = 20_000;
const MAX_TORRENT_REDIRECTS = 4;
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

export class TorrentDisabledError extends Error {
  constructor() {
    super('torrent desligado (TORRENT_ENABLED=false)');
    this.name = 'TorrentDisabledError';
  }
}

export class TorrentInvalidIdentifierError extends Error {
  constructor(identifier: string) {
    super(`identifier inválido: ${identifier}`);
    this.name = 'TorrentInvalidIdentifierError';
  }
}

export class TorrentUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TorrentUnavailableError';
  }
}

export class TorrentUntrustedSourceError extends Error {
  constructor(public hosts: string[]) {
    super(`o torrent aponta para hosts fora do archive.org: ${hosts.join(', ')}`);
    this.name = 'TorrentUntrustedSourceError';
  }
}

export class TorrentUnsafePathError extends TorrentUnavailableError {
  constructor() {
    super('o torrent declara um caminho de arquivo inseguro (para fora da pasta ou absoluto); recusado');
    this.name = 'TorrentUnsafePathError';
  }
}

export class TorrentNoPlayableVideoError extends Error {
  constructor() {
    super('este item não tem vídeo tocável no navegador (MP4/WebM)');
    this.name = 'TorrentNoPlayableVideoError';
  }
}

export class TorrentBadFileIndexError extends Error {
  constructor(index: number) {
    super(`o arquivo ${index} deste item não é um vídeo tocável`);
    this.name = 'TorrentBadFileIndexError';
  }
}

/** Monta a URL do torrent oficial da Archive. Devolve `null` se o identifier não for seguro. */
export const archiveTorrentUrl = (identifier: string): string | null => {
  if (!IDENTIFIER_RE.test(identifier) || identifier.includes('..')) return null;
  const id = encodeURIComponent(identifier);
  return `${ARCHIVE_HOST}/download/${id}/${id}_archive.torrent`;
};

const CONTENT_TYPES: Record<string, string> = {
  mp4: 'video/mp4',
  m4v: 'video/mp4',
  webm: 'video/webm',
  // Só o provider genérico serve estes (a Archive filtra por `isPlayableVideo`); o navegador pode não tocá-los.
  mkv: 'video/x-matroska',
  mov: 'video/quicktime',
};

const contentTypeFor = (name: string): string =>
  CONTENT_TYPES[name.slice(name.lastIndexOf('.') + 1).toLowerCase()] ?? 'application/octet-stream';

const hostOf = (url: string): string | null => {
  try {
    // O ponto final (`archive.org.`) é o FQDN raiz válido em DNS; normalizamos para não recusar
    // um host legítimo por causa dele.
    return new URL(url).hostname.toLowerCase().replace(/\.$/, '');
  } catch {
    return null;
  }
};

/**
 * Confere trackers e web seeds declarados pelo próprio `.torrent` contra `*.archive.org`.
 *
 * É a parte que impede o servidor local de virar cliente de URLs escolhidas por quem publicou: o
 * acervo da Archive é aberto para upload, então um item de terceiro poderia declarar
 * `announce`/`url-list` apontando para qualquer host (inclusive loopback) e o webtorrent faria a
 * requisição. `new URL().hostname` resiste a userinfo (`archive.org@evil.com`), prefixo
 * (`notarchive.org`) e sufixo (`archive.org.evil.com`).
 *
 * Falha FECHADA: uma URL que não parseia conta como host de terceiro. O webtorrent descartaria
 * essas entradas de qualquer forma, então recusar o item é conservador de propósito — a garantia
 * é "só o que conseguimos provar que é archive.org passa".
 */
export const assertArchiveOnlySources = (announce: readonly string[], urlList: readonly string[]): void => {
  const urls = [...announce, ...urlList];
  const foreign = [...new Set(urls.map(hostOf).filter((h): h is string => h === null || !ARCHIVE_HOST_RE.test(h)))];
  if (foreign.length > 0) throw new TorrentUntrustedSourceError(foreign);
};

const assertArchiveHttpsUrl = (raw: string): URL => {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new TorrentUntrustedSourceError([raw]);
  }
  const host = parsed.hostname.toLowerCase().replace(/\.$/, '');
  if (!ARCHIVE_HOST_RE.test(host)) throw new TorrentUntrustedSourceError([host || raw]);
  if (parsed.protocol !== 'https:' || parsed.port || parsed.username || parsed.password) {
    throw new TorrentUnavailableError('a URL do .torrent precisa ser https:// no archive.org');
  }
  return parsed;
};

const readCappedTorrent = async (res: Response): Promise<Buffer> => {
  // Checar o header antes de ler o corpo: depois do download o teto já não evita o tráfego.
  // (`Number(null)` é 0, então ausência de header precisa ser tratada explicitamente.)
  const declaredHeader = res.headers.get('content-length');
  const declared = declaredHeader === null ? Number.NaN : Number(declaredHeader);
  if (Number.isFinite(declared) && declared > MAX_TORRENT_BYTES) {
    await res.body?.cancel();
    throw new TorrentUnavailableError('o .torrent deste item é grande demais (Content-Length)');
  }

  if (!res.body) {
    // Fallback para mocks mínimos de Response em teste que implementam só `arrayBuffer()`.
    let buffer: Buffer;
    try {
      buffer = Buffer.from(await res.arrayBuffer());
    } catch (err) {
      throw new TorrentUnavailableError(`a leitura do .torrent deste item falhou (${(err as Error).message})`);
    }
    if (buffer.length > MAX_TORRENT_BYTES) throw new TorrentUnavailableError('o .torrent deste item é grande demais');
    return buffer;
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_TORRENT_BYTES) {
        await reader.cancel();
        throw new TorrentUnavailableError('o .torrent deste item é grande demais');
      }
      chunks.push(value);
    }
  } catch (err) {
    if (err instanceof TorrentUnavailableError) throw err;
    throw new TorrentUnavailableError(`a leitura do .torrent deste item falhou (${(err as Error).message})`);
  }
  return Buffer.concat(chunks, total);
};

/**
 * Baixa o `.torrent`, parseia e só devolve o buffer se a URL, todos os redirecionamentos e as
 * fontes declaradas dentro do arquivo forem do archive.org.
 *
 * O `add()` do webtorrent inicia a descoberta (tracker/DHT/web seed) na construção do Torrent, então
 * validar depois dele não adianta: a primeira requisição já teria saído. Esta função é a fronteira —
 * nada entra no engine sem passar por aqui, e é por isso que o fetch/parse tem erro tipado próprio
 * (sem isso, uma Archive fora do ar viraria 500 em vez de 502).
 */
export const loadTrustedTorrentBuffer = async (url: string): Promise<Buffer> => {
  let current = assertArchiveHttpsUrl(url);
  let res: Response | undefined;
  for (let hop = 0; ; hop++) {
    try {
      // `manual`: a Archive redireciona para `ia*.us.archive.org`, e cada salto precisa continuar em `*.archive.org`.
      res = await fetch(current.href, { redirect: 'manual', signal: AbortSignal.timeout(TORRENT_FETCH_TIMEOUT_MS) });
    } catch (err) {
      throw new TorrentUnavailableError(`não consegui baixar o .torrent deste item (${(err as Error).message})`);
    }
    if (!REDIRECT_STATUSES.has(res.status)) break;
    await res.body?.cancel();
    const location = res.headers.get('location');
    if (!location) throw new TorrentUnavailableError('a Archive redirecionou o .torrent sem dizer para onde');
    if (hop >= MAX_TORRENT_REDIRECTS) throw new TorrentUnavailableError('a Archive redirecionou o .torrent demais');
    let nextHref: string;
    try {
      nextHref = new URL(location, current).href;
    } catch {
      throw new TorrentUnavailableError('a Archive redirecionou o .torrent para um endereço inválido');
    }
    current = assertArchiveHttpsUrl(nextHref);
  }
  if (!res.ok) {
    await res.body?.cancel();
    throw new TorrentUnavailableError(`a Archive respondeu ${res.status} para o .torrent deste item`);
  }

  const buffer = await readCappedTorrent(res);
  if (buffer.length === 0) throw new TorrentUnavailableError('o .torrent deste item veio vazio');

  let parsed: { announce?: string[]; urlList?: string[]; files?: unknown };
  try {
    parsed = (await parseTorrent(buffer)) as { announce?: string[]; urlList?: string[]; files?: unknown };
  } catch (err) {
    throw new TorrentUnavailableError(`o .torrent deste item está corrompido (${(err as Error).message})`);
  }

  /**
   * O `parseTorrent` aceita um corpo de exatamente 20 bytes como *infohash cru*, sem lançar nada
   * (medido: `'isso não é bencode'` tem 20 bytes e vira `infoHash` com `files: undefined`). Sem
   * esta guarda esse corpo passaria pela validação com `announce`/`url-list` vazios e o webtorrent
   * sairia procurando peers no DHT por um infohash arbitrário, até estourar o timeout de metadata.
   * Um torrent de verdade sempre descreve pelo menos um arquivo.
   */
  if (!Array.isArray(parsed.files) || parsed.files.length === 0) {
    throw new TorrentUnavailableError('o .torrent deste item não descreve nenhum arquivo');
  }

  assertArchiveOnlySources(parsed.announce ?? [], parsed.urlList ?? []);
  return buffer;
};

type Torrent = ReturnType<InstanceType<typeof WebTorrent>['add']>;
type TorrentFile = Torrent['files'][number];

interface Handle {
  infoHash: string;
  identifier: string;
  torrent: Torrent;
  fileIndex: number;
  /** Falso até o primeiro arquivo ser escolhido; antes disso nada é baixado. */
  picked: boolean;
  lastAccess: number;
  /** Leituras em andamento. Enquanto houver uma, o handle não pode ser destruído. */
  activeStreams: number;
  /** Aceita contêineres que o navegador não toca (mkv...): o stream sai convertido pelo ffmpeg. */
  convert: boolean;
}

const handles = new Map<string, Handle>();
/** Aberturas em andamento por identifier: evita abrir o mesmo item duas vezes e conta no teto. */
const opening = new Map<string, Promise<Handle>>();
let client: InstanceType<typeof WebTorrent> | null = null;
let sweeper: ReturnType<typeof setInterval> | null = null;

/** Só para testes: troca o WebTorrent real por um falso (sem rede, sem disco). Ver `setTorrentClientForTests`. */
let clientFactoryForTests: (() => InstanceType<typeof WebTorrent>) | null = null;

const getClient = (): InstanceType<typeof WebTorrent> => {
  // WebTorrent se autodestrói num erro de rede (listen TCP, DHT): sem recriar, todo torrent seguinte
  // falharia com "client is destroyed" até reiniciar o servidor.
  if (client && !(client as { destroyed?: boolean }).destroyed) return client;
  if (clientFactoryForTests) {
    client = clientFactoryForTests();
    return client;
  }
  mkdirSync(config.torrent.downloadPath, { recursive: true });
  client = createTorrentClient({
    maxConns: config.torrent.maxConnections,
    // Teto modesto de upload: o app é player, não seedbox. `0` bloquearia o upload de vez e os
    // peers nos chocariam (ver comentário em config.ts) — quem encerra o seeding é o sweeper.
    uploadLimit: config.torrent.uploadLimitKbps * 1024,
  });
  // Sem este handler, um erro de rede do client derrubaria o processo inteiro.
  client.on('error', (err: Error) => console.error(`torrent: erro no client — ${err.message}`));
  return client;
};

const filesOf = (torrent: Torrent): TorrentFileLike[] => torrent.files.map((f) => ({ name: f.name, length: f.length }));

const destroyHandle = (handle: Handle): void => {
  handles.delete(handle.infoHash);
  handle.torrent.destroy();
};

/**
 * LRU: mantém no máximo `maxActive` torrents vivos, nunca derrubando um que esteja servindo bytes.
 *
 * Best-effort de propósito: se todos os handles estiverem com leitura ativa, um item novo ainda
 * abre (preferimos atender a quem clicou a estourar o teto). Como `opening` é contado, uma rajada
 * de aberturas simultâneas não fura o limite enquanto houver algo ocioso para recolher.
 */
const evictIfNeeded = (): void => {
  while (handles.size + opening.size >= config.torrent.maxActive) {
    const oldest = [...handles.values()]
      .filter((h) => h.activeStreams === 0)
      .sort((a, b) => a.lastAccess - b.lastAccess)[0];
    if (!oldest) return;
    destroyHandle(oldest);
  }
};

const waitForMetadata = (torrent: Torrent, identifier: string): Promise<void> =>
  new Promise((resolve, reject) => {
    const detach = (event: string, fn: (...args: never[]) => void) => {
      const emitter = torrent as unknown as { off?: (e: string, f: (...args: never[]) => void) => void; removeListener?: (e: string, f: (...args: never[]) => void) => void };
      if (typeof emitter.off === 'function') emitter.off(event, fn);
      else if (typeof emitter.removeListener === 'function') emitter.removeListener(event, fn);
    };
    const cleanup = () => {
      clearTimeout(timer);
      detach('ready', onReady);
      detach('error', onError);
      detach('close', onClose);
    };
    const onReady = () => {
      cleanup();
      resolve();
    };
    const onError = (err: Error) => {
      cleanup();
      reject(new TorrentUnavailableError(`${identifier}: ${err.message}`));
    };
    // O client que cai destrói os torrents sem 'error': sem isto a pessoa esperaria o timeout e leria "nenhum peer".
    const onClose = () => {
      cleanup();
      reject(new TorrentUnavailableError('o motor P2P caiu ao abrir a rede deste computador; veja o log do servidor'));
    };
    const timer = setTimeout(() => {
      cleanup();
      reject(new TorrentUnavailableError(`metadata não chegou em ${config.torrent.metadataTimeoutMs / 1000}s (nenhum peer respondeu)`));
    }, config.torrent.metadataTimeoutMs);
    timer.unref?.();

    torrent.once('ready', onReady);
    torrent.once('error', onError);
    torrent.once('close', onClose);
  });

export interface OpenTorrentResult {
  infoHash: string;
  identifier: string;
  name: string;
  totalLength: number;
  /** Todos os vídeos tocáveis no navegador, do mais leve ao mais pesado. */
  videoFiles: VideoCandidate[];
  selected: VideoCandidate;
  /** `streamUrl` já aponta para o arquivo escolhido — o índice vai na URL, não em estado do servidor. */
  streamUrl: string;
}

const streamUrlFor = (infoHash: string, fileIndex: number, convert = false): string =>
  `/api/torrent/${infoHash}/${convert ? 'live' : 'stream'}/${fileIndex}`;

/** Baixa só o arquivo escolhido. O anterior é solto; quem ainda o lê segura os próprios pedaços pelo stream. */
const pickFile = (handle: Handle, index: number): void => {
  if (handle.picked && handle.fileIndex === index) return;
  if (handle.picked) handle.torrent.files[handle.fileIndex]?.deselect();
  handle.torrent.files[index]?.select();
  handle.fileIndex = index;
  handle.picked = true;
};

/** Troca o derivado de um handle já aberto (ou só descreve o atual, se `fileIndex` for omitido). */
const applyFileIndex = (handle: Handle, fileIndex: number | undefined): OpenTorrentResult => {
  const opts = { convert: handle.convert };
  const candidates = rankVideoFiles(filesOf(handle.torrent), opts);
  if (candidates.length === 0) throw new TorrentNoPlayableVideoError();

  const selected = resolveVideoIndex(filesOf(handle.torrent), fileIndex, opts);
  if (!selected) throw new TorrentBadFileIndexError(fileIndex ?? -1);

  pickFile(handle, selected.index);
  handle.lastAccess = Date.now();
  return {
    infoHash: handle.infoHash,
    identifier: handle.identifier,
    name: handle.torrent.name,
    totalLength: handle.torrent.length,
    videoFiles: candidates,
    selected,
    streamUrl: streamUrlFor(handle.infoHash, selected.index, selected.convert),
  };
};

/**
 * Adiciona ao engine um torrent já validado pela fronteira (buffer da Archive ou magnet normalizado) e
 * espera a metadata. Quem chama garante que `torrentId` passou pela validação de fontes.
 */
const openFresh = async (torrentId: string | Buffer, identifier: string, requirePlayable: boolean, convert = false): Promise<Handle> => {
  evictIfNeeded();
  // `path` e `destroyStoreOnDestroy` só são lidos das options do `add` (o client não as repassa ao
  // construir o Torrent — ver `new Torrent(torrentId, this, opts)` no webtorrent). Sem repetir
  // aqui, os pedaços vão para a pasta temporária do sistema e nunca são apagados.
  const torrent = getClient().add(torrentId, {
    strategy: 'sequential',
    path: config.torrent.downloadPath,
    destroyStoreOnDestroy: true,
    // Pasta própria por torrent: destruir apaga arquivo por nome, e o nome vem de terceiros (ou já existe na pasta do usuário).
    addUID: true,
    // Sem isto o webtorrent baixa o torrent inteiro: 661 MB para tocar um arquivo de 44 MB. Quem escolhe é `pickFile`.
    deselect: true,
  });

  try {
    await waitForMetadata(torrent, identifier);
    // Archive e P2P usam chaves diferentes no `openShared`; se o mesmo infoHash já está aberto por
    // outro caminho, reaproveita o handle em vez de sobrescrevê-lo e deixar o antigo sem sweeper.
    const existing = handles.get(torrent.infoHash);
    if (existing && !existing.torrent.destroyed) {
      if (existing.torrent !== torrent) torrent.destroy();
      return existing;
    }
    // Antes de qualquer pedaço ser gravado: o webtorrent escreve em `path.join(pasta, file.path)` com
    // nomes vindos de peers. Um caminho hostil recusa o torrent inteiro (falha fechada).
    if (torrent.files.some((f) => !isSafeTorrentPath(f.path))) throw new TorrentUnsafePathError();
    if (requirePlayable && rankVideoFiles(filesOf(torrent), { convert }).length === 0) throw new TorrentNoPlayableVideoError();
  } catch (err) {
    torrent.destroy();
    throw err;
  }

  const handle: Handle = {
    infoHash: torrent.infoHash,
    identifier,
    torrent,
    fileIndex: 0,
    picked: false,
    lastAccess: Date.now(),
    activeStreams: 0,
    convert,
  };
  handles.set(handle.infoHash, handle);
  return handle;
};

/**
 * Reaproveita o handle aberto com a mesma chave ou abre um novo via `start`. Duas chamadas simultâneas
 * não abrem dois torrents: a segunda espera a primeira. O `finally` limpa mesmo se a abertura falhar,
 * então uma tentativa fracassada não deixa estado preso.
 */
const openShared = async (key: string, start: () => Promise<Handle>): Promise<Handle> => {
  const reuse = [...handles.values()].find((h) => h.identifier === key && !h.torrent.destroyed);
  if (reuse) return reuse;

  const inflight = opening.get(key);
  if (inflight) return inflight;

  const task = start();
  opening.set(key, task);
  try {
    return await task;
  } finally {
    opening.delete(key);
  }
};

/** Abre (ou reaproveita) o torrent de um item da Archive e escolhe o vídeo tocável. */
export const openArchiveTorrent = async (identifier: string, fileIndex?: number): Promise<OpenTorrentResult> => {
  if (!torrentEnabled()) throw new TorrentDisabledError();
  const url = archiveTorrentUrl(identifier);
  if (!url) throw new TorrentInvalidIdentifierError(identifier);

  // A fronteira: o `.torrent` é baixado, parseado e validado ANTES de o engine existir para ele.
  const handle = await openShared(identifier, () => loadTrustedTorrentBuffer(url).then((buffer) => openFresh(buffer, identifier, true)));
  return applyFileIndex(handle, fileIndex);
};

/**
 * Abre um vídeo de um torrent que veio de addon, a partir do magnet já normalizado por
 * `addonTorrentRef` (`torrent/addon-torrent.ts`). Usa a mesma chave do provider genérico, então um
 * torrent que já está aberto por outro caminho é reaproveitado em vez de baixar duas vezes.
 *
 * `episode` só entra em jogo quando o addon não indica arquivo: em pack de temporada o nome do
 * arquivo (`S01E02`) escolhe o episódio certo em vez do "primeiro vídeo tocável".
 */
export const openP2pVideo = async (
  infoHash: string,
  magnet: string,
  fileIndex?: number,
  episode?: EpisodeHint,
  convert = false,
): Promise<OpenTorrentResult> => {
  if (!torrentEnabled()) throw new TorrentDisabledError();
  const key = `torrent:${infoHash}`;
  const handle = await openShared(key, () => openFresh(magnet, key, false, convert));
  handle.convert = handle.convert || convert;
  if (fileIndex === undefined && episode) {
    const matched = episodeFileIndex(filesOf(handle.torrent), episode, { convert: handle.convert });
    if (matched !== null) return applyFileIndex(handle, matched);
  }
  return applyFileIndex(handle, fileIndex);
};

export interface TorrentFileInfo {
  index: number;
  /** Caminho dentro do torrent, normalizado pelo parser (é o que o webtorrent usa no disco). */
  path: string;
  length: number;
}

export interface GenericTorrentInfo {
  infoHash: string;
  name: string;
  files: TorrentFileInfo[];
}

/**
 * Abre (ou reaproveita) um torrent do provider genérico e devolve todos os arquivos, sem escolher
 * nenhum. `file` (o `.torrent` normalizado) dá a metadata na hora; sem ele o engine usa o magnet e
 * espera os peers. Serve também depois de o app reiniciar, quando só o magnet está guardado.
 */
export const openGenericTorrent = async (infoHash: string, magnet: string, file?: Buffer): Promise<GenericTorrentInfo> => {
  if (!torrentEnabled()) throw new TorrentDisabledError();
  const key = `torrent:${infoHash}`;
  const handle = await openShared(key, () => openFresh(file ?? magnet, key, false));
  handle.lastAccess = Date.now();
  return {
    infoHash,
    name: handle.torrent.name,
    files: handle.torrent.files.map((file, index) => ({ index, path: file.path, length: file.length })),
  };
};

export interface TorrentStatus {
  infoHash: string;
  identifier: string;
  name: string;
  selectedFile: string;
  /** 0..1 do arquivo escolhido. */
  progress: number;
  downloadSpeed: number;
  numPeers: number;
  downloaded: number;
  totalLength: number;
  streamUrl: string;
}

export const torrentStatus = (infoHash: string): TorrentStatus | null => {
  const handle = handles.get(infoHash);
  if (!handle || handle.torrent.destroyed) return null;
  const file = handle.torrent.files[handle.fileIndex];
  if (!file) return null;

  // De propósito NÃO renovamos `lastAccess` aqui. O cliente faz polling a cada 2s enquanto o painel
  // está montado, então renovar transformaria o poll em "atividade" e o sweeper nunca dispararia:
  // uma aba esquecida baixaria o arquivo inteiro, porque o webtorrent fica pedindo pedaços sozinho
  // (medido: ~50 MB em 20s sem nenhuma leitura). Quem segura o handle é a leitura de verdade —
  // `activeStreams` — e quem encerra é o fechamento explícito ou o sweeper.

  return {
    infoHash,
    identifier: handle.identifier,
    name: handle.torrent.name,
    selectedFile: file.name,
    progress: file.progress,
    downloadSpeed: handle.torrent.downloadSpeed,
    numPeers: handle.torrent.numPeers,
    // Do arquivo, como `totalLength`: o contador do torrent soma sobras e dava "281 MB de 43.8 MB".
    downloaded: Math.round(file.progress * file.length),
    totalLength: file.length,
    streamUrl: streamUrlFor(infoHash, handle.fileIndex, handle.convert && !isPlayableVideo(file.name)),
  };
};

export interface TorrentStreamTarget {
  name: string;
  length: number;
  contentType: string;
}

/**
 * Valida que `fileIndex` é um vídeo tocável deste torrent. Fica separado de `openTorrentStream`
 * para a rota decidir 404/416 antes de abrir qualquer socket.
 */
export const resolveStreamTarget = (
  infoHash: string,
  fileIndex: number,
  accept: (name: string) => boolean = isPlayableVideo,
): TorrentStreamTarget | null => {
  const handle = handles.get(infoHash);
  if (!handle || handle.torrent.destroyed) return null;
  const file = handle.torrent.files[fileIndex];
  if (!file || file.length === 0) return null;
  if (!accept(file.name)) return null;
  return { name: file.name, length: file.length, contentType: contentTypeFor(file.name) };
};

/**
 * Quantos bytes pedir ao iterador do webtorrent para servir exatamente `[start, end]`.
 *
 * O iterador trata `end` falsy como "até o fim do arquivo", e `0` é falsy: um range de um byte no
 * offset 0 viraria o arquivo inteiro. Pedimos sempre pelo menos `start + 1` e cortamos o excedente
 * na saída, então este valor é deliberadamente folgado — quem garante o tamanho é o corte.
 */
export const paddedIterEnd = (start: number, end: number): number => Math.max(end, start + 1);

/**
 * Consome `wanted` bytes do iterador e encerra. Extraído de `openTorrentStream` para ser testável
 * com um iterador falso — é onde mora a garantia de que o corpo não excede o `Content-Length`.
 * `onDone` roda uma única vez, em qualquer desfecho, e sempre antes de o stream terminar.
 */
export const streamExactBytes = (
  iterator: AsyncIterator<Uint8Array>,
  wanted: number,
  onDone: () => void,
): ReadableStream<Uint8Array> => {
  let sent = 0;
  let finalized = false;
  let cancelled = false;

  /** Roda uma única vez, em qualquer desfecho. Devolver o iterador é o que libera os pedaços. */
  const finalize = async (): Promise<void> => {
    if (finalized) return;
    finalized = true;
    onDone();
    // Sem o `return()` o webtorrent mantém os pedaços selecionados em prioridade alta até o
    // torrent morrer: o `_deselect` dele só acontece no `return()` ou no fim natural da iteração.
    try {
      await iterator.return?.(undefined);
    } catch {
      /* o iterador já pode ter morrido junto com o torrent */
    }
  };

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      if (cancelled) return;
      if (sent >= wanted) {
        await finalize();
        if (!cancelled) controller.close();
        return;
      }
      try {
        const { value, done } = await iterator.next();
        // Um `cancel()` pode ter acontecido enquanto o `next()` estava em voo: mexer no controller
        // aqui seria operação sobre um stream já fechado.
        if (cancelled) return;
        if (done) {
          await finalize();
          if (!cancelled) controller.close();
          return;
        }
        const remaining = wanted - sent;
        const out = value.length > remaining ? value.subarray(0, remaining) : value;
        sent += out.length;
        controller.enqueue(out);
      } catch (err) {
        await finalize();
        if (!cancelled) controller.error(err);
      }
    },
    async cancel() {
      cancelled = true;
      await finalize();
    },
  });
};

/**
 * Abre o stream do trecho `[start, end]` (inclusivo) do arquivo escolhido, contando como leitura
 * ativa do handle para o sweeper e o LRU não derrubarem o torrent no meio da reprodução.
 */
export const openTorrentStream = (infoHash: string, fileIndex: number, start: number, end: number): ReadableStream<Uint8Array> | null => {
  const handle = handles.get(infoHash);
  if (!handle || handle.torrent.destroyed) return null;
  const file = handle.torrent.files[fileIndex] as TorrentFile | undefined;
  if (!file || file.length === 0) return null;

  // Cria o iterador antes de contar o stream ativo: se lançar de forma síncrona, o handle não fica preso.
  const iterator = file[Symbol.asyncIterator]({ start, end: paddedIterEnd(start, end) });
  handle.lastAccess = Date.now();
  handle.activeStreams++;
  return streamExactBytes(iterator, end - start + 1, () => {
    handle.activeStreams = Math.max(0, handle.activeStreams - 1);
  });
};

export const closeTorrent = (infoHash: string): boolean => {
  const handle = handles.get(infoHash);
  if (!handle) return false;
  destroyHandle(handle);
  return true;
};

/** Destrói torrents sem leitura há mais de `idleMs`, exceto os que estão servindo bytes agora. */
export const sweepIdleTorrents = (now = Date.now()): number => {
  let closed = 0;
  for (const handle of [...handles.values()]) {
    if (handle.activeStreams > 0) continue;
    if (now - handle.lastAccess > config.torrent.idleMs) {
      destroyHandle(handle);
      closed++;
    }
  }
  return closed;
};

export const startTorrentSweeper = (): void => {
  if (sweeper || !torrentEnabled()) return;
  sweeper = setInterval(() => sweepIdleTorrents(), 60_000);
  // Não segura o processo vivo por causa do timer.
  sweeper.unref?.();
};

export const stopTorrents = (): void => {
  if (sweeper) {
    clearInterval(sweeper);
    sweeper = null;
  }
  for (const handle of [...handles.values()]) destroyHandle(handle);
  handles.clear();
  opening.clear();
  client?.destroy();
  client = null;
};

export const activeTorrentCount = (): number => handles.size;

/** Só para testes: `factory` substitui o WebTorrent real; `null` volta a usá-lo. Chame `stopTorrents` antes. */
export const setTorrentClientForTests = (factory: (() => unknown) | null): void => {
  clientFactoryForTests = factory as (() => InstanceType<typeof WebTorrent>) | null;
  client = null;
};
