import { withCache } from '../lib/cache.ts';
import { hasControlChar } from '../lib/text-guards.ts';
import { isAdultTitle } from '../lib/adult-filter.ts';
import { ValidationError } from '../lib/validation-error.ts';

const MINUTES = 60_000;
const SEARCH_URL = 'https://images-api.nasa.gov/search';
const ASSET_URL = 'https://images-api.nasa.gov/asset';
const MEDIA_HOST = 'images-assets.nasa.gov';
const MAX_ID_LEN = 200;

/**
 * NASA Images: API oficial, sem chave. A mídia da NASA é de uso livre (sem endosso); o catálogo já trazia a
 * coleção `nasa` do Internet Archive, mas esta API tem vídeos que não estão lá e entrega o MP4 direto.
 * https://images.nasa.gov/ e https://www.nasa.gov/nasa-brand-center/images-and-media/
 */
export const NASA_LICENSE = 'Mídia da NASA (uso livre, sem endosso)';

export interface NasaVideo {
  nasaId: string;
  title: string;
  description: string;
  year: string | null;
  thumbnailUrl: string | null;
  pageUrl: string;
  center: string;
}

export interface NasaVideoDetails extends NasaVideo {
  videoUrl: string;
  subtitleUrl: string | null;
  license: string;
}

interface NasaData {
  nasa_id?: string;
  title?: string;
  description?: string;
  date_created?: string;
  center?: string;
  media_type?: string;
}
interface NasaLink {
  href?: string;
  rel?: string;
  render?: string;
}
interface NasaItem {
  data?: NasaData[];
  links?: NasaLink[];
}
interface NasaSearchResponse {
  collection?: { items?: NasaItem[] };
}
interface NasaAssetResponse {
  collection?: { items?: Array<{ href?: string }> };
}

/** Ids reais têm espaço, apóstrofo, parêntese e até travessão; só barra/consulta/controle ficam de fora. */
export const isNasaId = (value: string): boolean =>
  value.length > 0 && value.length <= MAX_ID_LEN && value.trim() === value && !hasControlChar(value) && !/[/\\?#]/.test(value);

const stripHtml = (html: string | undefined): string =>
  (html ?? '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();

/** A API devolve `http://` no asset; a mesma origem responde em https, que é o único protocolo aceito. */
const toHttps = (raw: string | undefined): string | null => {
  if (!raw) return null;
  try {
    const u = new URL(raw.replace(/^http:\/\//i, 'https://'));
    if (u.protocol !== 'https:' || u.username || u.password || u.hostname !== MEDIA_HOST) return null;
    return u.href;
  } catch {
    return null;
  }
};

const thumbnailOf = (links: NasaLink[] | undefined): string | null => {
  const images = (links ?? [])
    .map((l) => toHttps(l.href))
    .filter((u): u is string => u !== null && /\.(jpe?g|png|webp)$/i.test(u));
  const rank = (u: string): number => (/~thumb\.jpg$/i.test(u) ? 0 : /~medium\.jpg$/i.test(u) ? 1 : 2);
  return images.sort((a, b) => rank(a) - rank(b))[0] ?? null;
};

const toVideo = (item: NasaItem): NasaVideo | null => {
  const data = item.data?.[0];
  if (!data?.nasa_id || !data.title || data.media_type !== 'video') return null;
  if (isAdultTitle(data.title)) return null;
  const year = /^\d{4}/.test(data.date_created ?? '') ? (data.date_created as string).slice(0, 4) : null;
  return {
    nasaId: data.nasa_id,
    title: data.title,
    description: stripHtml(data.description),
    year,
    thumbnailUrl: thumbnailOf(item.links),
    pageUrl: `https://images.nasa.gov/details/${encodeURIComponent(data.nasa_id)}`,
    center: data.center ?? '',
  };
};

/** Prefere o derivado leve (mobile), como o player da Archive; `orig` é o último recurso. */
const VIDEO_RANK = [/~mobile\.mp4$/i, /~preview\.mp4$/i, /~small\.mp4$/i, /~medium\.mp4$/i, /~large\.mp4$/i, /~orig\.mp4$/i];

export const pickNasaVideoUrl = (hrefs: string[]): string | null => {
  const urls = hrefs.map(toHttps).filter((u): u is string => u !== null);
  for (const re of VIDEO_RANK) {
    const hit = urls.find((u) => re.test(u));
    if (hit) return hit;
  }
  return urls.find((u) => /\.mp4$/i.test(u)) ?? null;
};

const fetchJson = async <T>(url: string): Promise<T> => {
  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) {
    await res.body?.cancel();
    throw new Error(`NASA respondeu ${res.status}`);
  }
  return (await res.json()) as T;
};

export const nasaSearchVideos = withCache(15 * MINUTES, async (query: string, limit = 24): Promise<NasaVideo[]> => {
  const url = new URL(SEARCH_URL);
  url.searchParams.set('media_type', 'video');
  url.searchParams.set('page_size', String(limit));
  if (query) url.searchParams.set('q', query);
  const data = await fetchJson<NasaSearchResponse>(url.href);
  return (data.collection?.items ?? []).map(toVideo).filter((v): v is NasaVideo => v !== null);
});

export const nasaVideoDetails = withCache(24 * 60 * MINUTES, async (nasaId: string): Promise<NasaVideoDetails | null> => {
  if (!isNasaId(nasaId)) throw new ValidationError('identificador inválido');
  const searchUrl = new URL(SEARCH_URL);
  searchUrl.searchParams.set('nasa_id', nasaId);
  searchUrl.searchParams.set('media_type', 'video');
  const [search, asset] = await Promise.all([
    fetchJson<NasaSearchResponse>(searchUrl.href),
    fetchJson<NasaAssetResponse>(`${ASSET_URL}/${encodeURIComponent(nasaId)}`),
  ]);
  const item = (search.collection?.items ?? [])[0];
  const video = item ? toVideo(item) : null;
  if (!video) return null;
  const hrefs = (asset.collection?.items ?? []).map((i) => i.href ?? '');
  const videoUrl = pickNasaVideoUrl(hrefs);
  if (!videoUrl) return null;
  const subtitleUrl = hrefs.map(toHttps).find((u): u is string => u !== null && /\.srt$/i.test(u)) ?? null;
  return { ...video, videoUrl, subtitleUrl, license: NASA_LICENSE };
});
