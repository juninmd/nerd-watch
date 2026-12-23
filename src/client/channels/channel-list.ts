import { ALL, groupByTab, itemsInTab, type TopicTab } from './channel-topics.ts';
import { filterItems, type ItemOrder, orderItems } from './telegram-items.ts';
import { applyVideoFilters, NO_FILTERS, type VideoFilters } from './video-filters.ts';

type ListItem = {
  messageId: string;
  caption: string | null;
  postedAt?: string | null;
  fileName?: string | null;
  topicId?: string | null;
  durationSeconds?: number | null;
};

export interface ChannelList<T> {
  /** Na ordem escolhida, na aba ativa e já filtrada pela busca: "Reproduzir tudo" e o clique no card usam esta lista. */
  matches: T[];
  /** Cabeçalho de grupo antes do 1º vídeo de cada subgrupo (só em "Todos" com abas), por `messageId`. */
  headings: Map<string, string>;
}

/**
 * Última ordenação de cada lista: digitar na busca, trocar de aba ou ligar um filtro não reordena o canal inteiro de novo.
 * A chave é o próprio array (novo a cada página que chega), então lista nova sempre é ordenada.
 */
const orderedLists = new WeakMap<readonly object[], Map<ItemOrder, readonly object[]>>();

const orderedOnce = <T extends ListItem>(items: T[], order: ItemOrder): T[] => {
  let byOrder = orderedLists.get(items);
  if (!byOrder) {
    byOrder = new Map();
    orderedLists.set(items, byOrder);
  }
  const hit = byOrder.get(order) as T[] | undefined;
  if (hit) return hit;
  const sorted = orderItems(items, order);
  byOrder.set(order, sorted);
  return sorted;
};

/**
 * Lista de vídeos do canal: em "Todos" os vídeos saem agrupados por subgrupo; cada aba mostra só o seu. Duração e
 * "não assistidos" filtram antes de agrupar, para o cabeçalho de cada subgrupo contar só o que aparece.
 */
export const buildChannelList = <T extends ListItem>(
  items: T[],
  order: ItemOrder,
  topic: string,
  tabs: readonly TopicTab[],
  q: string,
  filters: VideoFilters = NO_FILTERS,
  isWatched: (messageId: string) => boolean = () => false,
): ChannelList<T> => {
  const inTab = applyVideoFilters(itemsInTab(orderedOnce(items, order), topic), filters, isWatched);
  const grouped = topic === ALL && tabs.length > 0 ? groupByTab(inTab, tabs) : null;
  const headings = new Map<string, string>();
  for (const g of grouped ?? []) {
    const first = g.items[0];
    if (first) headings.set(first.messageId, `${g.tab.title} · ${g.items.length}`);
  }
  const base = grouped ? grouped.flatMap((g) => g.items) : inTab;
  return { matches: filterItems(base, q), headings };
};
