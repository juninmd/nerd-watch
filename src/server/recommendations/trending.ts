import { mapLimit } from '../lib/map-limit.ts';
import { cinemetaPopular, type PopularTitle } from '../providers/cinemeta-popular.ts';
import { tmdbEnabled, tmdbImageUrl, tmdbTrendingWeek, type TmdbTrendingItem } from '../providers/tmdb.ts';
import { tvmazeIdByImdb } from '../providers/tvmaze.ts';
import { kidsSafeTmdb } from '../profiles/kids.ts';
import type { MediaType } from '../types.ts';

export const TOP_SIZE = 10;

export interface TrendingTitle {
  mediaType: MediaType;
  title: string;
  year: string | null;
  releaseDate: string | null;
  overview: string | null;
  posterUrl: string | null;
  backdropUrl: string | null;
  rating: number | null;
  /** Ficha no app. `null` = nenhuma fonte ligada tem ficha deste título: o cliente leva para a busca. */
  ref: { source: 'tmdb' | 'tvmaze'; id: string } | null;
  /** De onde pedir o logo (o Cinemeta só conhece a id do IMDb). */
  logo: { source: 'tmdb' | 'imdb'; id: string };
  /** Como a biblioteca guarda as imagens desta fonte (caminho da TMDB ou URL completa). */
  stored: { posterPath: string | null; backdropPath: string | null };
}

export interface Trending {
  /** `week` = ranking da semana da TMDB; `popular` = populares do Cinemeta, que não dizem o período. */
  period: 'week' | 'popular';
  movies: TrendingTitle[];
  shows: TrendingTitle[];
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const score = (n: number | null | undefined): number | null => (typeof n === 'number' && n > 0 ? n : null);

const fromTmdb = (mediaType: MediaType, r: TmdbTrendingItem): TrendingTitle => {
  const date = r.release_date || r.first_air_date || '';
  const releaseDate = DATE_RE.test(date) ? date : null;
  return {
    mediaType,
    title: r.title ?? r.name ?? '',
    year: releaseDate?.slice(0, 4) ?? null,
    releaseDate,
    overview: r.overview?.trim() || null,
    posterUrl: tmdbImageUrl(r.poster_path, 'w342'),
    backdropUrl: tmdbImageUrl(r.backdrop_path, 'w1280'),
    rating: score(r.vote_average),
    ref: { source: 'tmdb', id: String(r.id) },
    logo: { source: 'tmdb', id: String(r.id) },
    stored: { posterPath: r.poster_path, backdropPath: r.backdrop_path },
  };
};

const fromPopular = (mediaType: MediaType, p: PopularTitle, tvmazeId: number | null): TrendingTitle => ({
  mediaType,
  title: p.title,
  year: p.year,
  releaseDate: p.releaseDate,
  overview: p.overview,
  posterUrl: p.posterUrl,
  backdropUrl: p.backdropUrl,
  rating: p.rating,
  ref: tvmazeId === null ? null : { source: 'tvmaze', id: String(tvmazeId) },
  logo: { source: 'imdb', id: p.imdbId },
  stored: { posterPath: p.posterUrl, backdropPath: p.backdropUrl },
});

/** Um tipo que falha não derruba o outro; os dois falhando, erro (para a próxima fonte tentar). */
const both = async (load: (mediaType: MediaType) => Promise<TrendingTitle[]>): Promise<Pick<Trending, 'movies' | 'shows'>> => {
  const [movies, shows] = await Promise.allSettled([load('movie'), load('tv')]);
  if (movies.status === 'rejected' && shows.status === 'rejected') throw movies.reason;
  return { movies: movies.status === 'fulfilled' ? movies.value : [], shows: shows.status === 'fulfilled' ? shows.value : [] };
};

const tmdbTop = (mediaType: MediaType, kids: boolean) =>
  tmdbTrendingWeek(mediaType).then((rows) =>
    rows
      .filter((r) => (r.title ?? r.name) && (!kids || kidsSafeTmdb(r.genre_ids)))
      .slice(0, TOP_SIZE)
      .map((r) => fromTmdb(mediaType, r)),
  );

const popularTop = async (mediaType: MediaType): Promise<TrendingTitle[]> => {
  const top = (await cinemetaPopular(mediaType)).slice(0, TOP_SIZE);
  // Sem chave, só série tem ficha (TVmaze). A tradução que falhar deixa o título sem ficha, não fora da lista.
  return mapLimit(top, 4, async (p) => fromPopular(mediaType, p, mediaType === 'tv' ? await tvmazeIdByImdb(p.imdbId).catch(() => null) : null));
};

/**
 * Os mais vistos do momento. Com chave, a semana da TMDB; sem ela (ou com ela fora do ar), os populares do Cinemeta.
 * O perfil infantil só recebe a TMDB filtrada: o Cinemeta não separa conteúdo de família com segurança.
 */
export const loadTrending = async (kids: boolean): Promise<Trending> => {
  if (tmdbEnabled()) {
    try {
      return { period: 'week', ...(await both((type) => tmdbTop(type, kids))) };
    } catch (err) {
      if (kids) throw err;
    }
  }
  if (kids) return { period: 'popular', movies: [], shows: [] };
  return { period: 'popular', ...(await both(popularTop)) };
};
