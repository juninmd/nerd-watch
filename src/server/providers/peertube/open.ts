import { isAdultTitle } from '../../lib/adult-filter.ts';
import { withCache } from '../../lib/cache.ts';
import { hasControlChar } from '../../lib/text-guards.ts';
import { ValidationError } from '../../lib/validation-error.ts';
import { fetchCapped, makeFetch } from '../public-http.ts';
import { SourceError } from '../sources/types.ts';
import { chooseFile, embedUrlOf, isVideoUuid, type VideoChoice } from './api.ts';
import { parseInstanceHost } from './host.ts';

const http = makeFetch();
/** Só para testes: troca o `fetch` por um falso. */
export const setPeertubeOpenFetchForTests = (next?: Parameters<typeof http.set>[0]): void => http.set(next);

const SEARCH_URL = 'https://sepiasearch.org/api/v1/search/videos';
const THUMB_HOST = 'sepiasearch.org';
const JSON_MAX_BYTES = 2 * 1024 * 1024;
const MAX_QUERY_LEN = 200;
const MINUTES = 60_000;
/** Ids de licença do PeerTube: 1–6 são as Creative Commons e 7 é a dedicação ao domínio público. Sem licença não entra. */
const LICENCE_IDS = ['1', '2', '3', '4', '5', '6', '7'];
const LICENCE_URLS: Record<number, string> = {
  1: 'https://creativecommons.org/licenses/by/4.0/',
  2: 'https://creativecommons.org/licenses/by-sa/4.0/',
  3: 'https://creativecommons.org/licenses/by-nd/4.0/',
  4: 'https://creativecommons.org/licenses/by-nc/4.0/',
  5: 'https://creativecommons.org/licenses/by-nc-sa/4.0/',
  6: 'https://creativecommons.org/licenses/by-nc-nd/4.0/',
  7: 'https://creativecommons.org/publicdomain/zero/1.0/',
};

export interface OpenPeertubeVideo {
  host: string;
  uuid: string;
  name: string;
  durationSeconds: number | null;
  thumbnailUrl: string | null;
  channel: string;
  license: string;
  pageUrl: string;
}

export interface OpenPeertubeDetails extends OpenPeertubeVideo {
  description: string;
  licenseUrl: string | null;
  videoUrl: string | null;
  embedUrl: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const str = (value: unknown, max: number): string => (typeof value === 'string' ? value.trim().slice(0, max) : '');

/** Miniatura só pelo proxy de imagens do Sepia (host fixo): nada de URL arbitrária vinda de instância alheia. */
const sepiaThumb = (raw: unknown): string | null => {
  if (typeof raw !== 'string') return null;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && u.hostname === THUMB_HOST && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
};

const licenceOf = (raw: unknown): { id: number; label: string } | null => {
  if (!isRecord(raw) || typeof raw.id !== 'number' || !(raw.id in LICENCE_URLS)) return null;
  return { id: raw.id, label: str(raw.label, 80) || 'Creative Commons' };
};

const toVideo = (raw: unknown): OpenPeertubeVideo | null => {
  if (!isRecord(raw) || raw.isLive === true || raw.nsfw === true) return null;
  const uuid = typeof raw.uuid === 'string' && isVideoUuid(raw.uuid) ? raw.uuid : null;
  const channel = isRecord(raw.channel) ? raw.channel : {};
  const host = parseInstanceHost(str(channel.host, 253));
  const licence = licenceOf(raw.licence);
  const name = str(raw.name, 200);
  if (!uuid || !host || !licence || !name || isAdultTitle(name)) return null;
  const duration = typeof raw.duration === 'number' && raw.duration > 0 ? Math.round(raw.duration) : null;
  return {
    host,
    uuid,
    name,
    durationSeconds: duration,
    thumbnailUrl: sepiaThumb(raw.thumbnailUrl),
    channel: str(channel.displayName, 100) || str(channel.name, 100),
    license: licence.label,
    pageUrl: `https://${host}/videos/watch/${uuid}`,
  };
};

const getJson = async (url: string): Promise<unknown> => {
  const res = await fetchCapped(http.get(), url, { headers: { Accept: 'application/json' } }, 15_000, JSON_MAX_BYTES).catch(() => {
    throw new SourceError('PeerTube indisponível no momento', 502);
  });
  if (res.status === 404) throw new SourceError('vídeo não encontrado', 404);
  if (res.status < 200 || res.status >= 300 || !res.bytes) throw new SourceError('PeerTube indisponível no momento', 502);
  try {
    return JSON.parse(new TextDecoder().decode(res.bytes)) as unknown;
  } catch {
    throw new SourceError('resposta inesperada do PeerTube', 502);
  }
};

/** Busca global (Sepia Search, o índice oficial do PeerTube) só entre vídeos com licença Creative Commons ou domínio público. */
export const searchOpenPeertube = withCache(15 * MINUTES, async (query: string, limit = 24): Promise<OpenPeertubeVideo[]> => {
  if (query.length > MAX_QUERY_LEN || hasControlChar(query)) throw new ValidationError('consulta inválida');
  const url = new URL(SEARCH_URL);
  url.searchParams.set('search', query || 'film');
  url.searchParams.set('count', String(limit));
  url.searchParams.set('sort', '-match');
  url.searchParams.set('nsfw', 'false');
  url.searchParams.set('isLive', 'false');
  url.searchParams.set('durationMin', '300');
  for (const id of LICENCE_IDS) url.searchParams.append('licenceOneOf', id);
  const body = await getJson(url.href);
  const rows = isRecord(body) && Array.isArray(body.data) ? body.data : [];
  return rows.map(toVideo).filter((v): v is OpenPeertubeVideo => v !== null);
});

const fetchDetails = async (host: string, uuid: string): Promise<OpenPeertubeDetails | null> => {
  const raw = await getJson(`https://${host}/api/v1/videos/${uuid}`);
  const base = toVideo(isRecord(raw) ? { ...raw, channel: { ...(isRecord(raw.channel) ? raw.channel : {}), host } } : null);
  if (!base || !isRecord(raw)) return null;
  const choice: VideoChoice = chooseFile(host, raw.files);
  const licence = licenceOf(raw.licence);
  return {
    ...base,
    thumbnailUrl: null,
    description: str(raw.description, 2000),
    licenseUrl: licence ? (LICENCE_URLS[licence.id] ?? null) : null,
    videoUrl: choice.kind === 'file' ? choice.url : null,
    embedUrl: embedUrlOf(host, uuid),
  };
};

const cachedDetails = withCache(30 * MINUTES, fetchDetails, (host, uuid) => `${host}/${uuid}`);

/** Ficha de um vídeo aberto. Recusa o que não tem licença livre, mesmo que alguém monte a URL na mão. */
export const openPeertubeDetails = (host: string, uuid: string): Promise<OpenPeertubeDetails | null> => {
  const safeHost = parseInstanceHost(host);
  if (!safeHost || !isVideoUuid(uuid)) throw new ValidationError('vídeo inválido');
  return cachedDetails(safeHost, uuid);
};
