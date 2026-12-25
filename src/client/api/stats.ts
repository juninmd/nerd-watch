import type { StatsSummary } from '../../server/stats/summary.ts';
import type { CatalogSource } from './catalog.ts';
import { getJson } from './http.ts';

export interface StatsQuery {
  year: number;
  tz: string;
  hpd: number;
}

export interface StatsTopTitleDto {
  titleId: string;
  title: string;
  /** O servidor exclui o Telegram: todo título do Top 10 tem ficha de catálogo. */
  source: CatalogSource;
  sourceId: string;
  mediaType: 'movie' | 'tv';
  posterUrl: string | null;
  /** Eventos de histórico no ano (episódio marcado, conclusão, revisão). */
  count: number;
}

/** Resumo do ano + Top 10 (ver `server/routes/stats.ts`). */
export type StatsResponse = StatsSummary & { topTitles: StatsTopTitleDto[] };

/** Resumo de estatísticas do ano (ver server/stats). O fuso e o ritmo vão na query; nada é guardado no servidor. */
export const getStats = (q: StatsQuery, signal?: AbortSignal): Promise<StatsResponse> =>
  getJson<StatsResponse>(`/api/stats?year=${q.year}&tz=${encodeURIComponent(q.tz)}&hpd=${q.hpd}`, signal);
