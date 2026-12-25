import { withCache } from '../lib/cache.ts';
import { CatalogRequestError, htmlToText, httpsUrlOrNull } from '../lib/catalog-text.ts';
import { normalizeGenres, normalizeRuntimeMinutes } from '../stats/catalog-fields.ts';
import { createRateLimiter, RateLimitExceededError } from '../lib/rate-limit.ts';
import { readTextLimited } from './sources/http.ts';

/**
 * TVmaze: séries e datas de exibição de episódios. Sem chave. Dados sob CC BY-SA: a atribuição
 * aparece no detalhe (ver `TVMAZE_ATTRIBUTION`).
 * Docs: https://www.tvmaze.com/api — limite documentado: 20 chamadas a cada 10 s por IP.
 */
const MINUTES = 60_000;
const BASE = 'https://api.tvmaze.com';
const TIMEOUT_MS = 10_000;
const MAX_JSON_BYTES = 8 * 1024 * 1024;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export const TVMAZE_ATTRIBUTION = { name: 'TVmaze', url: 'https://www.tvmaze.com/', license: 'CC BY-SA' } as const;

const limiter = createRateLimiter('TVmaze', 20, 10_000);

/** Só para testes: esvazia a janela do limite de chamadas. */
export const resetTvmazeRateLimitForTests = (): void => limiter.reset();

/** `embed` aceita lista: a TVmaze quer `embed[]=a&embed[]=b` (um único `embed=a` só vale sozinho). */
export const tvmazeGet = async (path: string, params: Record<string, string | string[]> = {}): Promise<unknown> => {
  try {
    limiter.acquire();
  } catch (err) {
    if (err instanceof RateLimitExceededError) throw new CatalogRequestError(429, err.message);
    throw err;
  }
  const url = new URL(`${BASE}${path}`);
  for (const [k, v] of Object.entries(params)) {
    if (Array.isArray(v)) for (const item of v) url.searchParams.append(`${k}[]`, item);
    else url.searchParams.set(k, v);
  }

  let res: Response;
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new CatalogRequestError(502, 'TVmaze indisponível no momento');
  }
  if (!res.ok) {
    await res.body?.cancel();
    if (res.status === 404) throw new CatalogRequestError(404, 'TVmaze: título não encontrado');
    if (res.status === 429) throw new CatalogRequestError(429, 'TVmaze: limite de requisições atingido, tente de novo em instantes');
    throw new CatalogRequestError(502, `TVmaze respondeu ${res.status}`);
  }
  try {
    return JSON.parse(await readTextLimited(res, MAX_JSON_BYTES));
  } catch {
    throw new CatalogRequestError(502, 'TVmaze devolveu uma resposta inesperada');
  }
};

export const unexpected = (): CatalogRequestError => new CatalogRequestError(502, 'TVmaze devolveu uma resposta inesperada');

export const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

export const imageOf = (raw: unknown): string | null => {
  if (!isRecord(raw)) return null;
  return httpsUrlOrNull(raw.medium) ?? httpsUrlOrNull(raw.original);
};

const yearOf = (date: string | null): string | null => (date ? date.slice(0, 4) : null);

export interface TvmazeShowSummary {
  id: number;
  name: string;
  year: string | null;
  status: string | null;
  overview: string | null;
  imageUrl: string | null;
  rating: number | null;
  /** Gêneros do show (o perfil infantil filtra por eles). */
  genres?: string[];
}

const toSummary = (show: Record<string, unknown>): TvmazeShowSummary => {
  if (typeof show.id !== 'number' || typeof show.name !== 'string') throw unexpected();
  const rating = isRecord(show.rating) && typeof show.rating.average === 'number' ? show.rating.average : null;
  return {
    id: show.id,
    name: show.name,
    year: yearOf(typeof show.premiered === 'string' ? show.premiered : null),
    status: typeof show.status === 'string' ? show.status : null,
    overview: htmlToText(typeof show.summary === 'string' ? show.summary : null),
    imageUrl: imageOf(show.image),
    rating,
    genres: Array.isArray(show.genres) ? show.genres.filter((g): g is string => typeof g === 'string') : [],
  };
};

/** `/search/shows?q=` devolve `[{ score, show }]`. */
export const tvmazeSearchShows = withCache(15 * MINUTES, async (query: string): Promise<TvmazeShowSummary[]> => {
  const data = await tvmazeGet('/search/shows', { q: query });
  if (!Array.isArray(data)) throw unexpected();
  return data.flatMap((hit) => (isRecord(hit) && isRecord(hit.show) ? [toSummary(hit.show)] : []));
});

export interface TvmazeEpisode {
  season: number;
  /** `null` em especiais sem número: o chamador decide se ignora. */
  number: number | null;
  name: string;
  airdate: string | null;
  runtime: number | null;
  overview: string | null;
  imageUrl: string | null;
}

export interface TvmazeShowDetails extends TvmazeShowSummary {
  officialUrl: string | null;
  pageUrl: string | null;
  premiered: string | null;
  ended: string | null;
  episodes: TvmazeEpisode[];
  /** Gêneros do show (`[]` se o campo faltar; a TVmaze sempre o envia). */
  genres: string[];
  /** Duração típica do episódio (`averageRuntime`, ou `runtime` quando não há média). */
  runtimeMinutes: number | null;
}

const toEpisode = (raw: unknown): TvmazeEpisode | null => {
  if (!isRecord(raw) || typeof raw.season !== 'number' || !Number.isInteger(raw.season)) return null;
  const airdate = typeof raw.airdate === 'string' && DATE_RE.test(raw.airdate) ? raw.airdate : null;
  return {
    season: raw.season,
    number: typeof raw.number === 'number' && Number.isInteger(raw.number) ? raw.number : null,
    name: typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : 'Sem título',
    airdate,
    runtime: typeof raw.runtime === 'number' ? raw.runtime : null,
    overview: htmlToText(typeof raw.summary === 'string' ? raw.summary : null),
    imageUrl: imageOf(raw.image),
  };
};

/** `/shows/:id?embed=episodes`: a documentação usa `embed=episodes` (sem colchetes). */
export const tvmazeShowDetails = withCache(60 * MINUTES, async (id: number): Promise<TvmazeShowDetails> => {
  const raw = await tvmazeGet(`/shows/${id}`, { embed: 'episodes' });
  if (!isRecord(raw)) throw unexpected();
  const summary = toSummary(raw);
  const embedded = isRecord(raw._embedded) && Array.isArray(raw._embedded.episodes) ? raw._embedded.episodes : [];
  const episodes = embedded.flatMap((ep) => {
    const parsed = toEpisode(ep);
    return parsed ? [parsed] : [];
  });
  return {
    ...summary,
    officialUrl: httpsUrlOrNull(raw.officialSite),
    pageUrl: httpsUrlOrNull(raw.url),
    premiered: typeof raw.premiered === 'string' && DATE_RE.test(raw.premiered) ? raw.premiered : null,
    ended: typeof raw.ended === 'string' && DATE_RE.test(raw.ended) ? raw.ended : null,
    episodes,
    genres: normalizeGenres(raw.genres) ?? [],
    runtimeMinutes: normalizeRuntimeMinutes(raw.averageRuntime ?? raw.runtime),
  };
});

/** Campos de apresentação de um show (canal, links, nota, gêneros) usados pela ficha da Agenda. */
export interface TvmazeShowExtras {
  /** Streaming (`webChannel`) ou emissora de TV (`network`). */
  channel: { name: string; url: string | null; web: boolean } | null;
  officialUrl: string | null;
  pageUrl: string | null;
  summary: string | null;
  rating: number | null;
  genres: string[];
  anime: boolean;
  imdbId: string | null;
  premiered: string | null;
}

const IMDB_RE = /^tt\d{5,10}$/;

export const showExtras = (show: Record<string, unknown>): TvmazeShowExtras => {
  const place = isRecord(show.webChannel) ? { raw: show.webChannel, web: true } : isRecord(show.network) ? { raw: show.network, web: false } : null;
  const channel = place && typeof place.raw.name === 'string' ? { name: place.raw.name, url: httpsUrlOrNull(place.raw.officialSite), web: place.web } : null;
  const genres = normalizeGenres(show.genres) ?? [];
  const lang = typeof show.language === 'string' ? show.language : '';
  return {
    channel,
    officialUrl: httpsUrlOrNull(show.officialSite),
    pageUrl: httpsUrlOrNull(show.url),
    summary: htmlToText(typeof show.summary === 'string' ? show.summary : null),
    rating: isRecord(show.rating) && typeof show.rating.average === 'number' ? show.rating.average : null,
    genres,
    anime: genres.includes('Anime') || (show.type === 'Animation' && lang === 'Japanese'),
    imdbId: isRecord(show.externals) && typeof show.externals.imdb === 'string' && IMDB_RE.test(show.externals.imdb) ? show.externals.imdb : null,
    premiered: typeof show.premiered === 'string' && DATE_RE.test(show.premiered) ? show.premiered : null,
  };
};

/** `/shows/:id` sem episódios: leve o bastante para a ficha de um item da Agenda. */
export const tvmazeShowInfo = withCache(60 * MINUTES, async (id: number): Promise<TvmazeShowExtras & { name: string }> => {
  const raw = await tvmazeGet(`/shows/${id}`);
  if (!isRecord(raw) || typeof raw.name !== 'string') throw unexpected();
  return { name: raw.name, ...showExtras(raw) };
});

/** Id da TVmaze a partir do id do IMDb (`/lookup/shows` redireciona para a série); `null` = a TVmaze não conhece. */
export const tvmazeIdByImdb = withCache(24 * 60 * MINUTES, async (imdbId: string): Promise<number | null> => {
  try {
    const raw = await tvmazeGet('/lookup/shows', { imdb: imdbId });
    return isRecord(raw) && typeof raw.id === 'number' ? raw.id : null;
  } catch (err) {
    if (err instanceof CatalogRequestError && err.status === 404) return null;
    throw err;
  }
});

export interface TvmazeScheduleItem {
  extras: TvmazeShowExtras;
  showId: number;
  showName: string;
  imageUrl: string | null;
  date: string;
  season: number;
  number: number;
  episodeName: string;
}

/** `/schedule/web?date=`: episódios de streaming do dia no mundo todo. Só estreias de temporada/série (episódio 1). */
export const tvmazeWebPremieres = withCache(3 * 60 * MINUTES, async (date: string): Promise<TvmazeScheduleItem[]> => {
  const data = await tvmazeGet('/schedule/web', { date });
  if (!Array.isArray(data)) throw unexpected();
  const out: TvmazeScheduleItem[] = [];
  for (const raw of data) {
    if (!isRecord(raw) || raw.number !== 1 || typeof raw.season !== 'number') continue;
    const embedded = isRecord(raw._embedded) && isRecord(raw._embedded.show) ? raw._embedded.show : null;
    if (!embedded || typeof embedded.id !== 'number' || typeof embedded.name !== 'string') continue;
    out.push({
      showId: embedded.id,
      showName: embedded.name,
      imageUrl: imageOf(embedded.image),
      extras: showExtras(embedded),
      date,
      season: raw.season,
      number: 1,
      episodeName: typeof raw.name === 'string' ? raw.name : '',
    });
  }
  return out;
});
