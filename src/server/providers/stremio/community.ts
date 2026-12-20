import { withCache } from '../../lib/cache.ts';
import { fetchCapped, makeFetch } from '../public-http.ts';
import { parseAddonUrl } from './url.ts';

const http = makeFetch();
/** Só para testes: troca o `fetch` por um falso. */
export const setCommunityFetchForTests = (next?: Parameters<typeof http.set>[0]): void => http.set(next);

/** Lista oficial de addons da comunidade que o próprio Stremio publica (JSON público, sem chave). */
const COLLECTION_URL = 'https://api.strem.io/addonscollection.json';
const MAX_BYTES = 2 * 1024 * 1024;
const MAX_ITEMS = 150;
const HOURS = 3_600_000;
/** Recursos que o app consome. Addons só de `stream` ficam de fora: o app só sugere o que traz catálogo, ficha ou legenda. */
const USEFUL = new Set(['catalog', 'meta', 'subtitles']);
const USEFUL_WITH_STREAMS = new Set([...USEFUL, 'stream']);
/** Torrent e debrid saem da vitrine; quem quiser instala colando o link, como sempre. */
const EXCLUDED_WORDS = /torrent|debrid|magnet|seed|iptv|xtream/i;

export interface CommunityAddon {
  manifestUrl: string;
  name: string;
  description: string;
  logo: string | null;
  resources: string[];
  catalogs: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const text = (value: unknown, max: number): string => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '');

const httpsLogo = (raw: unknown): string | null => {
  if (typeof raw !== 'string') return null;
  try {
    const u = new URL(raw);
    return u.protocol === 'https:' && !u.username && !u.password ? u.href : null;
  } catch {
    return null;
  }
};

const resourceNames = (raw: unknown): string[] =>
  Array.isArray(raw) ? raw.map((r) => (typeof r === 'string' ? r : isRecord(r) && typeof r.name === 'string' ? r.name : '')).filter(Boolean) : [];

/** `all`: instalação automática opt-in; inclui addons de stream e torrent (config e adulto continuam fora). */
export const toCommunityAddon = (entry: unknown, scope: 'showcase' | 'all' = 'showcase'): CommunityAddon | null => {
  if (!isRecord(entry) || !isRecord(entry.manifest) || typeof entry.transportUrl !== 'string') return null;
  const manifest = entry.manifest;
  const hints = isRecord(manifest.behaviorHints) ? manifest.behaviorHints : {};
  // Precisa de configuração própria (chave, conta): não instala com um clique.
  if (hints.configurationRequired === true || hints.adult === true) return null;
  const name = text(manifest.name, 80);
  const description = text(manifest.description, 300);
  const useful = scope === 'all' ? USEFUL_WITH_STREAMS : USEFUL;
  const resources = resourceNames(manifest.resources).filter((r) => useful.has(r));
  if (!name || resources.length === 0 || (scope === 'showcase' && EXCLUDED_WORDS.test(`${name} ${description}`))) return null;
  let manifestUrl: string;
  try {
    manifestUrl = parseAddonUrl(entry.transportUrl).manifestUrl;
  } catch {
    return null;
  }
  return {
    manifestUrl,
    name,
    description,
    logo: httpsLogo(manifest.logo),
    resources,
    catalogs: Array.isArray(manifest.catalogs) ? manifest.catalogs.length : 0,
  };
};

const fetchCollection = async (scope: 'showcase' | 'all'): Promise<CommunityAddon[]> => {
  const res = await fetchCapped(http.get(), COLLECTION_URL, { headers: { Accept: 'application/json' } }, 15_000, MAX_BYTES);
  if (res.status !== 200 || !res.bytes) throw new Error(`a lista da comunidade respondeu ${res.status}`);
  const data = JSON.parse(new TextDecoder().decode(res.bytes)) as unknown;
  if (!Array.isArray(data)) throw new Error('lista da comunidade inesperada');
  const seen = new Set<string>();
  const out: CommunityAddon[] = [];
  for (const entry of data) {
    const addon = toCommunityAddon(entry, scope);
    if (!addon || seen.has(addon.manifestUrl)) continue;
    seen.add(addon.manifestUrl);
    out.push(addon);
  }
  // Catálogos primeiro: é o que enche a tela Descobrir.
  return out.sort((a, b) => b.catalogs - a.catalogs || a.name.localeCompare(b.name)).slice(0, MAX_ITEMS);
};

const makeCached = () => withCache(6 * HOURS, fetchCollection, (scope: 'showcase' | 'all') => scope);
let cached = makeCached();
/** Só para testes: esquece a lista guardada. */
export const resetCommunityCacheForTests = (): void => {
  cached = makeCached();
};
export const communityAddons = (): Promise<CommunityAddon[]> => cached('showcase');
/** Lista completa (com stream/torrent) que alimenta a instalação automática. */
export const communityAddonsAll = (): Promise<CommunityAddon[]> => cached('all');
