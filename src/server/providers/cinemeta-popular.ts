import { withCache } from '../lib/cache.ts';
import { fetchCapped, makeFetch } from './public-http.ts';

/**
 * Populares do Cinemeta (addon oficial do Stremio, sem chave): a vitrine de quem não tem chave TMDB. O endereço
 * público do catálogo só redireciona para este host, e o app não segue redirecionamento de terceiro.
 */
const http = makeFetch();
/** Só para testes: troca o `fetch` (nunca sai da rede durante `bun test`). */
export const setCinemetaPopularFetchForTests = (next?: Parameters<typeof http.set>[0]): void => http.set(next);

const BASE = 'https://cinemeta-catalogs.strem.io/top/catalog';
const MAX_BYTES = 2 * 1024 * 1024;
const TIMEOUT_MS = 6_000;

export interface PopularTitle {
  imdbId: string;
  title: string;
  year: string | null;
  releaseDate: string | null;
  overview: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  rating: number | null;
}

const IMAGE_RE = /^https:\/\/images\.metahub\.space\/[\w./-]{1,200}$/;
/** Só o servidor de imagens do Cinemeta: o endereço vira `src` no cliente. */
const image = (raw: unknown): string | null => (typeof raw === 'string' && IMAGE_RE.test(raw) ? raw : null);
const text = (raw: unknown): string => (typeof raw === 'string' ? raw.trim() : '');

export const parsePopular = (body: unknown): PopularTitle[] => {
  const metas = body && typeof body === 'object' ? (body as { metas?: unknown }).metas : null;
  if (!Array.isArray(metas)) return [];
  return metas.flatMap((raw: unknown) => {
    if (!raw || typeof raw !== 'object') return [];
    const m = raw as Record<string, unknown>;
    const title = text(m.name);
    const imdbId = text(m.imdb_id);
    if (!title || !/^tt\d{5,10}$/.test(imdbId)) return [];
    const rating = Number(text(m.imdbRating) || Number.NaN);
    return [
      {
        imdbId,
        title,
        year: /^\d{4}/.exec(text(m.releaseInfo))?.[0] ?? null,
        releaseDate: /^\d{4}-\d{2}-\d{2}(?=T|$)/.exec(text(m.released))?.[0] ?? null,
        overview: text(m.description) || null,
        posterUrl: image(m.poster),
        backdropUrl: image(m.background),
        rating: rating > 0 && rating <= 10 ? rating : null,
      },
    ];
  });
};

export const cinemetaPopular = withCache(6 * 60 * 60_000, async (mediaType: 'movie' | 'tv'): Promise<PopularTitle[]> => {
  const url = `${BASE}/${mediaType === 'movie' ? 'movie' : 'series'}/top.json`;
  const res = await fetchCapped(http.get(), url, { headers: { Accept: 'application/json' } }, TIMEOUT_MS, MAX_BYTES);
  if (res.status < 200 || res.status >= 300 || !res.bytes) throw new Error(`cinemeta respondeu ${res.status}`);
  return parsePopular(JSON.parse(new TextDecoder().decode(res.bytes)) as unknown);
});
