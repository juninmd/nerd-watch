import { json } from './http.ts';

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
