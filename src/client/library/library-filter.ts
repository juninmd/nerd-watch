import {
  type LibraryViewQuery,
  SAVED_VIEW_SORTS,
  SAVED_VIEW_SOURCES,
  SAVED_VIEW_STATUSES,
  type SavedViewSort,
} from '../../server/saved-views/schema.ts';
import type { WatchStatus } from '../../server/types.ts';
import type { LibraryItemDto } from '../api/index.ts';

export type StatusFilter = WatchStatus | 'all';
export type SourceFilter = LibraryItemDto['title']['source'] | 'all';

type Filterable = Pick<LibraryItemDto, 'watchStatus'> & { title: Pick<LibraryItemDto['title'], 'source'> };

/** Origem primeiro, status depois: as contagens das abas descrevem só o que a origem escolhida mostra. */
export const filterBySource = <T extends Filterable>(items: T[], source: SourceFilter): T[] =>
  source === 'all' ? items : items.filter((i) => i.title.source === source);

export const filterByStatus = <T extends Filterable>(items: T[], status: StatusFilter): T[] =>
  status === 'all' ? items : items.filter((i) => i.watchStatus === status);

const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Filtro por nome, sem acento e sem caixa ("pokemon" acha "Pokémon"). Vazio devolve tudo. */
export const filterByName = <T extends { title: { title: string } }>(items: T[], query: string): T[] => {
  const q = fold(query.trim());
  return q ? items.filter((i) => fold(i.title.title).includes(q)) : items;
};

/**
 * Busca por nome somada à busca do servidor (gênero, sinopse, ano). `serverIds` nulo = o servidor
 * ainda não respondeu (ou falhou): fica só o filtro por nome, que é instantâneo.
 */
export const filterByQuery = <T extends { titleId: string; title: { title: string } }>(
  items: T[],
  query: string,
  serverIds: ReadonlySet<string> | null,
): T[] => {
  if (!query.trim() || !serverIds) return filterByName(items, query);
  const byName = new Set(filterByName(items, query));
  return items.filter((i) => byName.has(i) || serverIds.has(i.titleId));
};

type Sortable = { rating: number | null; title: { title: string } };

/** "recentes" é a ordem que o servidor já manda (atividade). Os demais ordenam uma cópia; empate fica na ordem original. */
export const sortLibraryItems = <T extends Sortable>(items: T[], sort: SavedViewSort): T[] => {
  if (sort === 'recent') return [...items];
  if (sort === 'title') return [...items].sort((a, b) => a.title.title.localeCompare(b.title.title, 'pt-BR', { sensitivity: 'base' }));
  // Sem nota vira -1: fica depois de qualquer nota, inclusive 0.
  return [...items].sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1));
};

/** Aplica uma visão inteira (origem, status, ordem). O layout é da tela, não do filtro. */
export const applyLibraryQuery = <T extends Filterable & Sortable>(items: T[], query: Pick<LibraryViewQuery, 'status' | 'source' | 'sort'>): T[] =>
  sortLibraryItems(filterByStatus(filterBySource(items, query.source), query.status), query.sort);

export const countByStatus = (items: Array<Pick<LibraryItemDto, 'watchStatus'>>): Record<StatusFilter, number> => {
  const counts: Record<StatusFilter, number> = { all: items.length, want: 0, watching: 0, watched: 0, dropped: 0 };
  for (const item of items) counts[item.watchStatus]++;
  return counts;
};

type Tagged = { tags?: string[] };

/** Tag escolhida no filtro; `''` = todas. Item sem tags só aparece em "todas". */
export const filterByTag = <T extends Tagged>(items: T[], tag: string): T[] =>
  tag ? items.filter((i) => i.tags?.includes(tag)) : items;

/** Tags em uso, da mais usada para a menos (empate em ordem alfabética), com a contagem para o rótulo. */
export const tagCounts = (items: Tagged[]): Array<{ tag: string; count: number }> => {
  const counts = new Map<string, number>();
  for (const i of items) for (const t of i.tags ?? []) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag, 'pt-BR'));
};

export interface LibraryState {
  status: StatusFilter;
  source: SourceFilter;
  sort: SavedViewSort;
  /** Trecho do nome; vazio = sem filtro. */
  name: string;
  tag: string;
}

export const EMPTY_LIBRARY_STATE: LibraryState = { status: 'all', source: 'all', sort: 'recent', name: '', tag: '' };

const oneOf = <T extends string>(options: readonly T[], value: string | null, fallback: T): T =>
  options.find((o) => o === value) ?? fallback;

/** Filtros guardados no endereço: recarregar, voltar da ficha e compartilhar o link mantêm a mesma vista. */
export const readLibraryState = (query: URLSearchParams): LibraryState => ({
  status: oneOf<StatusFilter>(SAVED_VIEW_STATUSES, query.get('status'), 'all'),
  source: oneOf<SourceFilter>(SAVED_VIEW_SOURCES, query.get('source'), 'all'),
  sort: oneOf(SAVED_VIEW_SORTS, query.get('sort'), 'recent'),
  name: query.get('q') ?? '',
  tag: query.get('tag') ?? '',
});

/** Só o que foge do padrão entra no endereço: a biblioteca sem filtro continua `/library`. */
export const libraryPath = (state: LibraryState): string => {
  const params = new URLSearchParams();
  if (state.status !== 'all') params.set('status', state.status);
  if (state.source !== 'all') params.set('source', state.source);
  if (state.sort !== 'recent') params.set('sort', state.sort);
  if (state.name.trim()) params.set('q', state.name.trim());
  if (state.tag) params.set('tag', state.tag);
  const text = params.toString();
  return text ? `/library?${text}` : '/library';
};
