/**
 * Filtros da lista de vídeos do canal além da busca: faixa de duração e "só não assistidos". Valem para os vídeos já
 * carregados no app; a API do Telegram não filtra por duração nem sabe o que foi assistido aqui, então não há versão
 * no servidor. A tela do canal lê o histórico inteiro sozinha (`load-all.ts`), então o filtro acaba valendo para tudo.
 */
export type DurationRange = 'any' | 'short' | 'medium' | 'long';

/** Limites em segundos: até 10 min, de 10 a 40 min, mais de 40 min (episódio de anime ~24 min cai em "médio"). */
const SHORT_MAX = 10 * 60;
const LONG_MIN = 40 * 60;

export const DURATION_OPTIONS: readonly { value: DurationRange; label: string }[] = [
  { value: 'any', label: 'Qualquer duração' },
  { value: 'short', label: 'Curtos (até 10 min)' },
  { value: 'medium', label: 'Médios (10 a 40 min)' },
  { value: 'long', label: 'Longos (mais de 40 min)' },
];

export interface VideoFilters {
  duration: DurationRange;
  /** Esconde os vídeos marcados como vistos (fim do vídeo ou "marcar como visto"). */
  unwatched: boolean;
}

export const NO_FILTERS: VideoFilters = { duration: 'any', unwatched: false };

export const hasFilters = (f: VideoFilters): boolean => f.duration !== 'any' || f.unwatched;

/** Vídeo sem duração conhecida só aparece em "Qualquer duração": não dá para dizer se é curto ou longo. */
export const inDurationRange = (seconds: number | null | undefined, range: DurationRange): boolean => {
  if (range === 'any') return true;
  if (!seconds || seconds <= 0) return false;
  if (range === 'short') return seconds <= SHORT_MAX;
  if (range === 'long') return seconds > LONG_MIN;
  return seconds > SHORT_MAX && seconds <= LONG_MIN;
};

/** Aplica os filtros mantendo a ordem. `isWatched` vem das posições salvas (por `messageId`). */
export const applyVideoFilters = <T extends { messageId: string; durationSeconds?: number | null }>(
  items: T[],
  filters: VideoFilters,
  isWatched: (messageId: string) => boolean,
): T[] => {
  if (!hasFilters(filters)) return items;
  return items.filter((i) => inDurationRange(i.durationSeconds, filters.duration) && !(filters.unwatched && isWatched(i.messageId)));
};
