import type { WatchStatus } from '../../server/types.ts';
import { pluralize } from '../ui/pluralize.ts';
import { type EpisodeMarker, isEpisodeWatched } from '../library/episode-progress.ts';
import { episodeLabel } from '../../shared/episode-label.ts';

/** Episódio no formato comum das fichas (TMDB e TVmaze): a tela de episódios não sabe de onde veio. */
export interface EpisodeView {
  season: number;
  number: number;
  name: string;
  airDate: string | null;
  runtime: number | null;
  overview: string | null;
  stillUrl: string | null;
  rating: number | null;
  /** Selo extra (ex.: "especial"); `null` no episódio comum. */
  tag?: string | null;
}

export type EpisodeSort = 'number' | 'rating' | 'recent';

export interface EpisodeFilter {
  query: string;
  onlyUnseen: boolean;
  sort: EpisodeSort;
}

export type EpisodeState = 'current' | 'watched' | 'unseen';

/** Busca sem acento e sem caixa: "cafe" acha "Café". */
const fold = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export const episodeState = (marker: EpisodeMarker | null, ep: Pick<EpisodeView, 'season' | 'number'>): EpisodeState => {
  if (marker?.season === ep.season && marker.episode === ep.number) return 'current';
  return isEpisodeWatched(marker, ep.season, ep.number) ? 'watched' : 'unseen';
};

/** Aplica busca (número, nome ou sinopse), "só não vistos" e ordem. Não altera a lista recebida. */
export const filterEpisodes = (episodes: EpisodeView[], filter: EpisodeFilter, marker: EpisodeMarker | null): EpisodeView[] => {
  const q = fold(filter.query.trim());
  const out = episodes.filter((ep) => {
    if (filter.onlyUnseen && episodeState(marker, ep) === 'watched') return false;
    if (!q) return true;
    return String(ep.number) === q || fold(ep.name).includes(q) || fold(ep.overview ?? '').includes(q);
  });
  if (filter.sort === 'rating') return out.sort((a, b) => (b.rating ?? -1) - (a.rating ?? -1) || a.number - b.number);
  if (filter.sort === 'recent') return out.sort((a, b) => b.number - a.number);
  return out.sort((a, b) => a.number - b.number);
};

interface SeasonCount {
  number: number;
  count: number;
}

/** Episódios vistos de uma temporada pelo marcador: anteriores completas, a do marcador até ele, posteriores zero. */
export const seasonWatched = ({ number, count }: SeasonCount, marker: EpisodeMarker | null): number => {
  if (!marker || number > marker.season) return 0;
  return number < marker.season ? count : Math.min(count, Math.max(0, marker.episode));
};

/** Total visto da série; especiais (temporada 0) ficam fora da conta. */
export const progressFromMarker = (seasons: readonly SeasonCount[], marker: EpisodeMarker | null): { watched: number; total: number } =>
  seasons
    .filter((s) => s.number > 0)
    .reduce((sum, s) => ({ watched: sum.watched + seasonWatched(s, marker), total: sum.total + s.count }), { watched: 0, total: 0 });

/**
 * Barra "24 de 73 episódios" do destaque; sem marcador (ou sem episódios) não há barra. Série marcada como assistida
 * conta inteira, mesmo que o marcador tenha ficado no meio.
 */
export const seriesProgress = (
  seasons: readonly SeasonCount[],
  marker: EpisodeMarker | null,
  status?: WatchStatus | null,
): { value: number; label: string } | null => {
  const { watched: upToMarker, total } = progressFromMarker(seasons, marker);
  const watched = status === 'watched' ? total : upToMarker;
  if (watched === 0 || total === 0) return null;
  return { value: watched / total, label: `${watched} de ${pluralize(total, 'episódio', 'episódios')}` };
};

/** Nome da temporada no seletor, com o que já foi visto: "Temporada 2 · 4 de 10". */
export const seasonLabel = (season: SeasonCount & { name: string }, marker: EpisodeMarker | null): string =>
  marker ? `${season.name} · ${seasonWatched(season, marker)} de ${season.count}` : `${season.name} · ${season.count} ep.`;

/**
 * Último episódio da temporada para "marcar temporada como vista": `null` quando não há episódios ou quando o
 * marcador já cobre esse episódio. Usa o maior número carregado, então nunca aponta para um episódio fora da lista.
 */
export const seasonCompletionTarget = <T extends Pick<EpisodeView, 'season' | 'number'>>(
  episodes: readonly T[],
  marker: EpisodeMarker | null,
): T | null => {
  let last: T | null = null;
  for (const ep of episodes) if (!last || ep.number > last.number) last = ep;
  if (!last || isEpisodeWatched(marker, last.season, last.number)) return null;
  return last;
};

/** `T2 · E07` ou `Especial 7`: código curto usado nos cartões e no modal. */
export const episodeCode = (ep: Pick<EpisodeView, 'season' | 'number'>): string =>
  episodeLabel(ep.season, ep.number, `T${ep.season} · E${String(ep.number).padStart(2, '0')}`);

/**
 * Anti-spoiler: episódio depois do marcador esconde imagem e sinopse. Só vale para série com marcador (na sua
 * lista); sem ele, não há o que estragar. `reveal` = a pessoa pediu para ver tudo.
 */
export const hidesSpoiler = (state: EpisodeState, marker: EpisodeMarker | null, reveal: boolean): boolean =>
  !reveal && marker !== null && state === 'unseen';
