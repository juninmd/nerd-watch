import { getJson, json } from './http.ts';
import type { LibraryItemDto } from './library.ts';
import type { MediaType, TitleSource } from '../../server/types.ts';

export interface ForYouDto {
  tmdbId: number;
  mediaType: 'movie' | 'tv';
  title: string;
  posterUrl: string | null;
  voteAverage: number;
  year: string | null;
  because: string;
}

export const listForYou = (): Promise<{ items: ForYouDto[] }> => fetch('/api/recommendations').then((r) => json<{ items: ForYouDto[] }>(r));

export type TasteDto = LibraryItemDto & { because: string };

export const listTaste = (): Promise<{ items: TasteDto[] }> => fetch('/api/recommendations/taste').then((r) => json<{ items: TasteDto[] }>(r));

export interface SessionEpisodeDto {
  seasonNumber: number;
  episodeNumber: number;
  name: string;
}

/** Candidato de "Sessão agora": filme em "quero ver" ou próximo episódio de série em andamento. */
export interface SessionOptionDto {
  kind: 'movie' | 'episode';
  titleId: string;
  source: TitleSource;
  sourceId: string;
  mediaType: MediaType;
  title: string;
  posterUrl: string | null;
  releaseDate: string | null;
  voteAverage: number | null;
  overview: string | null;
  genres: string[];
  /** `null` = duração desconhecida: fica fora do cálculo em vez de chutar. */
  runtimeMinutes: number | null;
  episode: SessionEpisodeDto | null;
}

export const listSessionOptions = (signal?: AbortSignal): Promise<{ items: SessionOptionDto[] }> =>
  getJson<{ items: SessionOptionDto[] }>('/api/recommendations/session', signal);
