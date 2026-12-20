import type { LibraryItem } from '../repo/library.ts';
import { decodeGenres } from '../stats/catalog-fields.ts';
import type { WatchStatus } from '../types.ts';

/** Perfil de gosto local: funciona sem TMDB, só com o que a pessoa já marcou na biblioteca. */

export const TASTE_LIMIT = 12;
/** Abaixo disso o perfil é palpite: poucos títulos avaliados não definem gosto. */
export const MIN_SIGNALS = 3;
const UNRATED_WATCHED = 0.5;
const DROPPED_SIGNAL = -0.8;
/** Afinidade mínima para um gênero contar como "gosta". */
const LIKED = 0.2;

/** Quanto um título pesa no gosto: nota alta puxa para cima, nota baixa e abandono puxam para baixo. */
/** "Quero ver" não é sinal de gosto (ninguém assistiu): fica de fora do perfil e só aparece como candidato. */
export const signalFor = (status: Exclude<WatchStatus, 'want'>, rating: number | null): number => {
  if (status === 'dropped') return DROPPED_SIGNAL;
  if (rating === null) return UNRATED_WATCHED;
  return (rating - 5) / 5;
};

export type Affinity = Map<string, number>;

/** Afinidade por gênero em -1..1: soma dos sinais normalizada pelo maior valor absoluto. Sem sinal suficiente, vazio. */
export const buildAffinity = (items: readonly LibraryItem[]): Affinity => {
  const sums = new Map<string, number>();
  let signals = 0;
  for (const it of items) {
    const genres = decodeGenres(it.title.genres);
    if (!genres?.length) continue;
    if (it.watch_status === 'want') continue;
    const s = signalFor(it.watch_status, it.rating);
    signals++;
    for (const g of genres) sums.set(g, (sums.get(g) ?? 0) + s);
  }
  if (signals < MIN_SIGNALS) return new Map();
  const peak = Math.max(...[...sums.values()].map(Math.abs), 0);
  return peak === 0 ? new Map() : new Map([...sums].map(([g, v]) => [g, v / peak]));
};

export interface TastePick {
  item: LibraryItem;
  because: string;
}

/** Da fila "quero ver", o que mais combina com o gosto; só entra quem tem algum gênero que a pessoa de fato curte. */
export const rankBacklog = (items: readonly LibraryItem[], limit = TASTE_LIMIT): TastePick[] => {
  const affinity = buildAffinity(items);
  if (affinity.size === 0) return [];
  const picks: Array<TastePick & { score: number }> = [];
  for (const item of items) {
    if (item.watch_status !== 'want') continue;
    const genres = decodeGenres(item.title.genres) ?? [];
    const liked = genres.map((g) => ({ g, a: affinity.get(g) ?? 0 })).filter((x) => x.a >= LIKED).sort((a, b) => b.a - a.a);
    if (liked.length === 0) continue;
    const mean = genres.reduce((sum, g) => sum + (affinity.get(g) ?? 0), 0) / genres.length;
    // A nota do catálogo só desempata: gosto pessoal pesa mais que média geral.
    const score = mean + (item.title.vote_average ?? 0) / 100;
    picks.push({ item, score, because: liked.slice(0, 2).map((x) => x.g).join(' e ') });
  }
  return picks
    .sort((a, b) => b.score - a.score || a.item.title.title.localeCompare(b.item.title.title, 'pt-BR'))
    .slice(0, limit)
    .map(({ item, because }) => ({ item, because }));
};
