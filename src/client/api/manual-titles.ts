import { json } from './http.ts';
import type { LibraryItemDto } from './library.ts';

export interface ManualTitleInput {
  title: string;
  mediaType: 'movie' | 'tv';
  year?: number | null;
  overview?: string | null;
  posterUrl?: string | null;
}

export type ManualTitleDto = LibraryItemDto & { overview: string | null };

const send = <T>(url: string, method: string, body: ManualTitleInput): Promise<T> =>
  fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).then((r) => json<T>(r));

/** Cria o título e já põe em "quero ver". */
export const createManualTitle = (input: ManualTitleInput): Promise<LibraryItemDto> => send('/api/manual-titles', 'POST', input);

export const getManualTitle = (sourceId: string): Promise<ManualTitleDto> =>
  fetch(`/api/manual-titles/${encodeURIComponent(sourceId)}`).then((r) => json<ManualTitleDto>(r));

export const updateManualTitle = (sourceId: string, input: ManualTitleInput): Promise<ManualTitleDto> =>
  send(`/api/manual-titles/${encodeURIComponent(sourceId)}`, 'PATCH', input);
