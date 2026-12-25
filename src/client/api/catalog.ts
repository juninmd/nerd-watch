import type { WatchStatus } from '../../server/types.ts';
import type { LibraryEntryDto } from './library.ts';
import { getJson, json } from './http.ts';

/** Fontes de catálogo com página de detalhe própria. Telegram tem outra rota (canais). */
export type CatalogSource = 'tmdb' | 'archive' | 'tvmaze' | 'anilist' | 'manual';

export interface SearchResultDto {
  source: CatalogSource;
  sourceId: string;
  mediaType: 'movie' | 'tv';
  title: string;
  overview: string;
  posterUrl: string | null;
  releaseDate: string | null;
  voteAverage: number | null;
  /** Status na sua biblioteca; ausente quando o título ainda não está nela. */
  libraryStatus?: WatchStatus;
}

/** Item achado em um catálogo de addon Stremio; abre na tela do addon (`/addons/<id>/<type>/<itemId>`). */
export interface AddonSearchHitDto {
  addonId: string;
  addonName: string;
  id: string;
  type: string;
  name: string;
  poster: string | null;
  year: string | null;
}

export interface SearchResponse {
  results: SearchResultDto[];
  addonResults: AddonSearchHitDto[];
  tmdbEnabled: boolean;
  /** Perfil infantil: o servidor só devolveu títulos de família e infantis. */
  kids?: boolean;
}

export const search = (q: string, signal?: AbortSignal): Promise<SearchResponse> =>
  getJson<SearchResponse>(`/api/search?q=${encodeURIComponent(q)}`, signal);

/** Fontes da busca, na ordem em que aparecem na tela. */
export const SEARCH_SOURCES = ['tmdb', 'tvmaze', 'anilist', 'archive', 'addons'] as const;
export type SearchSource = (typeof SEARCH_SOURCES)[number];

/** Uma fonte só: a tela de busca pede todas em paralelo e mostra cada uma quando chega. */
export const searchSource = (q: string, source: SearchSource, signal?: AbortSignal): Promise<SearchResponse> =>
  getJson<SearchResponse>(`/api/search?q=${encodeURIComponent(q)}&source=${source}`, signal);

export interface TitleSuggestionDto {
  title: string;
  year: string | null;
  mediaType: 'movie' | 'tv';
}

export const suggestTitles = (q: string, signal?: AbortSignal): Promise<TitleSuggestionDto[]> =>
  getJson<{ suggestions: TitleSuggestionDto[] }>(`/api/search/suggest?q=${encodeURIComponent(q)}`, signal)
    .then((d) => d.suggestions);

export interface TmdbDetailDto {
  titleId: string;
  title: string;
  overview: string;
  posterUrl: string | null;
  backdropUrl: string | null;
  releaseDate: string | null;
  voteAverage: number;
  status: string;
  trailerKey: string | null;
  seasons: Array<{
    seasonNumber: number;
    name: string;
    overview: string;
    airDate: string | null;
    posterUrl: string | null;
    episodeCount: number;
  }>;
  watchProviders: {
    link: string | null;
    flatrate: Array<{ name: string; logoUrl: string | null }>;
    rent: Array<{ name: string; logoUrl: string | null }>;
    buy: Array<{ name: string; logoUrl: string | null }>;
  };
  library: LibraryEntryDto | null;
  /** `true` quando a TMDB não respondeu e a ficha veio do banco local (sem trailer nem provedores). */
  cached?: boolean;
}

export const getTmdbTitle = (mediaType: 'movie' | 'tv', id: string): Promise<TmdbDetailDto> =>
  fetch(`/api/tmdb/${mediaType}/${id}`).then((r) => json<TmdbDetailDto>(r));

export interface EpisodeDto {
  episodeNumber: number;
  name: string;
  overview: string;
  airDate: string | null;
  runtime: number | null;
  stillUrl: string | null;
}

export interface SeasonResponse {
  episodes: EpisodeDto[];
}

export const getTmdbSeason = (id: string, seasonNumber: number): Promise<SeasonResponse> =>
  fetch(`/api/tmdb/tv/${id}/season/${seasonNumber}`).then((r) => json<SeasonResponse>(r));

export interface ArchiveDetailDto {
  titleId: string;
  identifier: string;
  title: string;
  overview: string;
  year: string | null;
  posterUrl: string;
  embedUrl: string;
  torrentUrl: string;
  detailsUrl: string;
  subtitleUrl: string | null;
  /** `false` quando o item só tem .ogv/.avi/.mkv — aí não faz sentido oferecer o player P2P. */
  hasPlayableVideo?: boolean;
  /** Arquivo MP4/WebM para o player do app; nulo quando só o embed da Archive serve. */
  directVideoUrl?: string | null;
  library: LibraryEntryDto | null;
}

export const getArchiveTitle = (identifier: string): Promise<ArchiveDetailDto> =>
  fetch(`/api/archive/${identifier}`).then((r) => json<ArchiveDetailDto>(r));

export interface AttributionDto {
  name: string;
  url: string;
  license?: string;
}

export interface TvmazeEpisodeDto {
  episodeNumber: number;
  name: string;
  airDate: string | null;
  runtime: number | null;
  overview: string | null;
  stillUrl: string | null;
}

export interface TvmazeDetailDto {
  titleId: string;
  sourceId: string;
  title: string;
  overview: string | null;
  posterUrl: string | null;
  premiered: string | null;
  ended: string | null;
  status: string | null;
  voteAverage: number | null;
  pageUrl: string | null;
  officialUrl: string | null;
  attribution: AttributionDto;
  seasons: Array<{ seasonNumber: number; name: string; episodes: TvmazeEpisodeDto[] }>;
  library: LibraryEntryDto | null;
}

export const getTvmazeTitle = (id: string): Promise<TvmazeDetailDto> => fetch(`/api/tvmaze/${id}`).then((r) => json<TvmazeDetailDto>(r));

export interface AnilistDetailDto {
  titleId: string;
  sourceId: string;
  mediaType: 'movie' | 'tv';
  title: string;
  romaji: string | null;
  english: string | null;
  native: string | null;
  format: string | null;
  status: string | null;
  year: string | null;
  overview: string | null;
  posterUrl: string | null;
  voteAverage: number | null;
  episodes: number | null;
  /** Trailer do YouTube informado pelo AniList, quando existe. */
  trailerKey: string | null;
  /** Capa larga do AniList (fundo do hero), quando existe. */
  bannerUrl: string | null;
  pageUrl: string | null;
  nextEpisode: { episode: number; airDate: string } | null;
  attribution: AttributionDto;
  library: LibraryEntryDto | null;
}

export const getAnilistTitle = (id: string): Promise<AnilistDetailDto> => fetch(`/api/anilist/${id}`).then((r) => json<AnilistDetailDto>(r));

export interface ArchiveMovieDto {
  identifier: string;
  title: string;
  overview: string;
  year: string | null;
  thumbnailUrl: string;
  embedUrl: string;
  torrentUrl: string;
  detailsUrl: string;
}

export interface ArchiveSearchResponse {
  results: ArchiveMovieDto[];
}

export const searchArchive = (q = '', collection = 'all', signal?: AbortSignal): Promise<ArchiveSearchResponse> =>
  getJson<ArchiveSearchResponse>(`/api/archive/search?q=${encodeURIComponent(q)}&collection=${encodeURIComponent(collection)}`, signal);


export interface ArchiveCollectionDto {
  id: string;
  label: string;
}

export const getArchiveCollections = (): Promise<ArchiveCollectionDto[]> =>
  fetch('/api/archive/collections').then((r) => json<{ collections: ArchiveCollectionDto[] }>(r)).then((d) => d.collections);

export interface SourceCompareDto {
  match: { id: string; name: string } | null;
  rows: Array<{ field: string; label: string; tmdb: string; tvmaze: string; differs: boolean }>;
}

export const compareTmdbTv = (id: string): Promise<SourceCompareDto> => fetch(`/api/tmdb/tv/${id}/compare`).then((r) => json<SourceCompareDto>(r));
