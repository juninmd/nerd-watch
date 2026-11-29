import type { SavedViewSort } from '../../server/saved-views/schema.ts';
import type { SourceFilter } from './library-filter.ts';

/** Opções dos seletores da Biblioteca. */
export const LIBRARY_SOURCES: Array<{ value: SourceFilter; label: string }> = [
  { value: 'all', label: 'todas as origens' },
  { value: 'tmdb', label: 'filmes e séries' },
  { value: 'archive', label: 'domínio público' },
  { value: 'tvmaze', label: 'TVmaze' },
  { value: 'anilist', label: 'AniList' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'manual', label: 'adicionados à mão' },
];

export const LIBRARY_SORTS: Array<{ value: SavedViewSort; label: string }> = [
  { value: 'recent', label: 'mais recentes' },
  { value: 'title', label: 'título A–Z' },
  { value: 'rating', label: 'maior nota' },
];
