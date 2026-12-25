import { getJson, json } from './index.ts';
import type { LibraryViewQuery } from '../../server/saved-views/schema.ts';

/** Visões salvas da biblioteca (nome + filtro, ordem e layout). Espelha `routes/saved-views.ts`. */
export interface SavedViewDto {
  id: string;
  name: string;
  query: LibraryViewQuery;
  createdAt: string;
  updatedAt: string;
}

/** Contagem e capas de cada visão, calculadas no servidor. Espelha `GET /api/views/smart`. */
export interface SmartCountDto {
  id: string;
  count: number;
  covers: Array<string | null>;
}

const JSON_HEADERS = { 'Content-Type': 'application/json' };

export const listSmartCounts = (signal?: AbortSignal): Promise<{ items: SmartCountDto[] }> =>
  getJson('/api/views/smart', signal);

export const listSavedViews = (signal?: AbortSignal): Promise<{ items: SavedViewDto[] }> =>
  getJson('/api/views', signal);

export const createSavedView = (name: string, query: LibraryViewQuery): Promise<SavedViewDto> =>
  fetch('/api/views', { method: 'POST', headers: JSON_HEADERS, body: JSON.stringify({ name, query }) }).then((r) => json<SavedViewDto>(r));

export const updateSavedView = (id: string, patch: { name?: string; query?: LibraryViewQuery }): Promise<SavedViewDto> =>
  fetch(`/api/views/${encodeURIComponent(id)}`, { method: 'PATCH', headers: JSON_HEADERS, body: JSON.stringify(patch) }).then((r) =>
    json<SavedViewDto>(r),
  );

export const deleteSavedView = (id: string): Promise<void> =>
  fetch(`/api/views/${encodeURIComponent(id)}`, { method: 'DELETE' }).then((res) => {
    if (!res.ok) throw new Error('não foi possível excluir a visão');
  });
