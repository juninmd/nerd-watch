import type { SavedViewSort } from '../../server/saved-views/schema.ts';
import type { SourceFilter } from './library-filter.ts';

/** Opções dos seletores da Biblioteca. */
export const LIBRARY_SOURCES: Array<{ value: SourceFilter; label: string }> = [
  { value: 'all', label: 'Todas as origens' },
  { value: 'tmdb', label: 'Filmes e séries' },
  { value: 'archive', label: 'Domínio público' },
  { value: 'tvmaze', label: 'TVmaze' },
  { value: 'anilist', label: 'AniList' },
  { value: 'telegram', label: 'Telegram' },
  { value: 'manual', label: 'Adicionados à mão' },
];

export const LIBRARY_SORTS: Array<{ value: SavedViewSort; label: string }> = [
  { value: 'recent', label: 'Mais recentes' },
  { value: 'title', label: 'Título A–Z' },
  { value: 'rating', label: 'Maior nota' },
];
