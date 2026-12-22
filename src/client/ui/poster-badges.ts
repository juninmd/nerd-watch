import type { WatchStatus } from '../../server/types.ts';

/** Novidade do título: episódios novos pedem ação e vêm antes do status. Sem DOM. */
export type PosterFlag = { kind: 'new'; label: string };

export const posterFlag = (_status: WatchStatus | undefined, newEpisodes = 0): PosterFlag | null =>
  newEpisodes > 0 ? { kind: 'new', label: newEpisodes === 1 ? '1 ep. novo' : `${newEpisodes} ep. novos` } : null;

/** Nota de 0 a 10 com uma casa ("7.8"); zero ou ausente é "sem nota" e não aparece. */
export const scoreLabel = (score: number | null | undefined): string | null =>
  typeof score === 'number' && Number.isFinite(score) && score > 0 ? (Math.round(Math.min(score, 10) * 10) / 10).toFixed(1) : null;

export const STATUS_LABEL: Record<WatchStatus, string> = {
  want: 'Quero ver',
  watching: 'Assistindo',
  watched: 'Assistido',
  dropped: 'Abandonado',
};

/** Os quatro status na ordem dos seletores: o que está na tela agora vem primeiro. */
export const STATUS_OPTIONS = (['watching', 'want', 'watched', 'dropped'] as const).map((key) => ({ key, label: STATUS_LABEL[key] }));

/**
 * Linha de fatos sob o nome do pôster ("2011 · Assistindo · ★ 8.9"). Texto corrido em vez de selos sobre a imagem:
 * o pôster fica limpo e o leitor de tela lê a mesma coisa que se vê.
 */
export const posterFacts = (p: { meta?: string; status?: WatchStatus; isPublicDomain?: boolean; score?: number | null }): string =>
  [p.meta, p.status ? STATUS_LABEL[p.status] : p.isPublicDomain ? 'Domínio público' : null, scoreLabel(p.score) ? `★\u00a0${scoreLabel(p.score)}` : null]
    .filter(Boolean)
    .join(' · ');
