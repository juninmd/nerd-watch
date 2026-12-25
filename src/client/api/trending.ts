import type { TrendingTitle } from '../../server/recommendations/trending.ts';
import { getJson } from './http.ts';

/** Título em alta; `inLibrary` é da pessoa que pediu. */
export type TrendingTitleDto = TrendingTitle & { inLibrary: boolean };

export interface TrendingDto {
  period: 'week' | 'popular';
  movies: TrendingTitleDto[];
  shows: TrendingTitleDto[];
}

export const getTrending = (signal?: AbortSignal): Promise<TrendingDto> => getJson<TrendingDto>('/api/trending', signal);
