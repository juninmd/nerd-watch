import type { LibraryHistoryKind, WatchStatus } from '../../server/types.ts';
import type { CatalogSource } from './catalog.ts';
import { getJson, json } from './http.ts';

export interface LibraryEntryDto {
  id: string;
  title_id: string;
  watch_status: WatchStatus;
  rating: number | null;
  notes: string | null;
  current_season: number | null;
  current_episode: number | null;
  rewatch_count: number;
  /** JSON cru da coluna; leia com `parseStoredTags`. Ausente em respostas antigas. */
  tags?: string | null;
  added_at: string;
  updated_at: string;
}

export interface LibraryItemDto {
  id: string;
  titleId: string;
  watchStatus: WatchStatus;
  rating: number | null;
  notes: string | null;
  currentSeason: number | null;
  currentEpisode: number | null;
  rewatchCount: number;
  tags?: string[];
  addedAt: string;
  updatedAt: string;
  title: {
    id: string;
    sourceId: string;
    source: CatalogSource | 'telegram';
    mediaType: 'movie' | 'tv';
    title: string;
    /** Só vem para o que está em andamento (destaque do Início). */
    overview?: string | null;
    posterUrl: string | null;
    /** Imagem larga para o destaque; `null` quando a fonte não tem. */
    backdropUrl?: string | null;
    releaseDate: string | null;
    voteAverage: number | null;
  };
}

export interface LibraryListResponse {
  items: LibraryItemDto[];
  /** Quantas entradas o filtro de status pega no servidor (com `limit`, mais do que `items`). */
  total: number;
}

export const listLibrary = (status?: WatchStatus, signal?: AbortSignal): Promise<LibraryListResponse> =>
  getJson<LibraryListResponse>(`/api/library${status ? `?status=${status}` : ''}`, signal);

/** Ids dos títulos que batem com a busca no servidor (nome, nome original, gênero, sinopse, ano). */
export const searchLibraryTitles = (q: string, signal?: AbortSignal): Promise<{ titleIds: string[] }> =>
  getJson<{ titleIds: string[] }>(`/api/library/search?q=${encodeURIComponent(q)}`, signal);

export interface AddToLibraryInput {
  source: CatalogSource;
  sourceId: string;
  mediaType: 'movie' | 'tv';
  title: string;
  overview?: string;
  posterPath?: string | null;
  backdropPath?: string | null;
  releaseDate?: string | null;
  voteAverage?: number | null;
  watchStatus?: WatchStatus;
}

export const addToLibrary = (input: AddToLibraryInput): Promise<LibraryItemDto> =>
  fetch('/api/library', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }).then((r) =>
    json<LibraryItemDto>(r),
  );

export interface UpNextItemDto {
  titleId: string;
  title: { sourceId: string; source: CatalogSource | 'telegram'; mediaType: 'movie' | 'tv'; title: string; posterUrl: string | null };
  seasonNumber: number;
  episodeNumber: number;
  episodeName: string;
  runtime: number | null;
  activityAt: string;
  /** Vídeo de canal vinculado a este episódio: o card leva para ele, não para a série. */
  channelVideo: { channelId: string; messageId: string } | null;
  /** Episódios que estrearam depois do marcador desde a última atividade (selo "novos ep."). */
  newEpisodes: number;
}

export const listUpNext = (limit = 12, signal?: AbortSignal): Promise<{ items: UpNextItemDto[] }> =>
  getJson<{ items: UpNextItemDto[] }>(`/api/library/up-next?limit=${limit}`, signal);

export interface PatchLibraryInput {
  watchStatus?: WatchStatus;
  rating?: number | null;
  notes?: string | null;
  currentSeason?: number | null;
  currentEpisode?: number | null;
  tags?: string[];
}

export const patchLibrary = (titleId: string, patch: PatchLibraryInput): Promise<LibraryItemDto> =>
  fetch(`/api/library/${titleId}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(patch) }).then(
    (r) => json<LibraryItemDto>(r),
  );

export interface MarkThroughResult {
  changed: boolean;
  previous: { watchStatus: WatchStatus; currentSeason: number | null; currentEpisode: number | null } | null;
  item: LibraryItemDto;
}

export const markProgressThrough = (titleId: string, seasonNumber: number, episodeNumber: number): Promise<MarkThroughResult> =>
  fetch(`/api/library/${titleId}/progress`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ seasonNumber, episodeNumber }),
  }).then((r) => json<MarkThroughResult>(r));
export interface LibraryHistoryItemDto {
  id: string;
  kind: LibraryHistoryKind;
  at: string;
  detail: string | null;
}

export interface LibraryHistoryPageDto {
  items: LibraryHistoryItemDto[];
  total: number;
  limit: number;
  offset: number;
}

export const getLibraryHistory = (titleId: string, limit: number, offset: number): Promise<LibraryHistoryPageDto> =>
  fetch(`/api/library/${titleId}/history?limit=${limit}&offset=${offset}`).then((r) => json<LibraryHistoryPageDto>(r));

/** Revisão: só funciona com o título marcado como assistido (senão o servidor responde 409). */
export const rewatchLibrary = (titleId: string): Promise<LibraryItemDto> =>
  fetch(`/api/library/${titleId}/rewatch`, { method: 'POST' }).then((r) => json<LibraryItemDto>(r));

export const removeFromLibrary = (entryId: string): Promise<void> =>
  fetch(`/api/library/${entryId}`, { method: 'DELETE' }).then((res) => {
    if (!res.ok) throw new Error('falha ao remover');
  });

export interface RefreshMetadataDto {
  titleId: string;
  seasons: number;
  episodes: number;
  refreshedAt: string;
}

/** Re-busca temporadas, episódios e datas na TMDB. Erro 429 traz a mensagem de espera (cooldown de 60 s). */
export const refreshTitleMetadata = (titleId: string): Promise<RefreshMetadataDto> =>
  fetch(`/api/library/${titleId}/refresh`, { method: 'POST' }).then((r) => json<RefreshMetadataDto>(r));

export type BulkLibraryInput = { titleIds: string[]; action: 'remove' } | { titleIds: string[]; action: 'status'; watchStatus: WatchStatus };

export const bulkLibrary = (input: BulkLibraryInput): Promise<{ affected: number }> =>
  fetch('/api/library/bulk', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }).then((r) =>
    json<{ affected: number }>(r),
  );

export interface RelinkTarget {
  source: CatalogSource;
  sourceId: string;
  mediaType: 'movie' | 'tv';
  title: string;
  overview?: string | null;
  posterPath?: string | null;
  releaseDate?: string | null;
  voteAverage?: number | null;
}

/** "Vínculo errado?": move a entrada da biblioteca (status, nota, histórico, listas) para o título escolhido. */
export const relinkLibrary = (titleId: string, target: RelinkTarget): Promise<{ titleId: string; source: CatalogSource; sourceId: string; mediaType: 'movie' | 'tv' }> =>
  fetch(`/api/library/${titleId}/relink`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(target) }).then((r) =>
    json<{ titleId: string; source: CatalogSource; sourceId: string; mediaType: 'movie' | 'tv' }>(r),
  );

export interface DiaryEntryDto {
  id: string;
  at: string;
  rating: number | null;
  title: { id: string; title: string; source: string; sourceId: string; mediaType: 'movie' | 'tv'; posterUrl: string | null };
}

export interface DiaryPageDto {
  items: DiaryEntryDto[];
  total: number;
  limit: number;
  offset: number;
}

export const getDiary = (limit: number, offset: number): Promise<DiaryPageDto> =>
  fetch(`/api/library/diary/entries?limit=${limit}&offset=${offset}`).then((r) => json<DiaryPageDto>(r));
