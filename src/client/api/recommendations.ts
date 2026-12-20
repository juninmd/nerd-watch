import { json } from './http.ts';
import type { LibraryItemDto } from './library.ts';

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
