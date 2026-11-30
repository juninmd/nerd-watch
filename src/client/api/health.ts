import { getJson } from './http.ts';

export interface HealthResponse {
  ok: boolean;
  /** Versão do app (package.json). Ausente em servidor antigo. */
  version?: string;
  tmdbEnabled: boolean;
  openSubtitlesEnabled: boolean;
  torrentEnabled: boolean;
  telegramBotEnabled: boolean;
  /** Algum destino de aviso (webhook, ntfy, Discord, Telegram) está configurado no `.env`. */
  notifyEnabled: boolean;
  notifyLeadDays: number;
  /** O servidor exige ACCESS_TOKEN (então "Sair" faz sentido). */
  accessEnabled: boolean;
}

export const health = (signal?: AbortSignal): Promise<HealthResponse> => getJson<HealthResponse>('/api/health', signal);

export interface SourceProbeDto {
  id: string;
  label: string;
  ok: boolean;
  ms: number | null;
}

export const healthSources = (signal?: AbortSignal): Promise<{ sources: SourceProbeDto[] }> =>
  getJson<{ sources: SourceProbeDto[] }>('/api/health/sources', signal);
