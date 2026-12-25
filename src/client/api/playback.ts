import type { RemotePosition } from '../player/playback-merge.ts';
import type { StoredPosition } from '../player/playback-store.ts';

/** Vídeo de canal vinculado que avançou "Onde parei" ao ser assistido (ver telegram-link-progress no servidor). */
export interface LinkedProgressDto {
  titleId: string;
  seasonNumber: number;
  episodeNumber: number;
  changed: boolean;
  previous: { watchStatus: 'want' | 'watching' | 'watched' | 'dropped'; currentSeason: number | null; currentEpisode: number | null } | null;
  entryId: string | null;
}

export interface PlaybackApi {
  list(offset: number, limit: number): Promise<RemotePosition[]>;
  put(key: string, position: StoredPosition, opts?: { keepalive?: boolean }): Promise<LinkedProgressDto | null>;
  remove(key: string, opts?: { keepalive?: boolean }): Promise<void>;
}

export class PlaybackApiError extends Error {
  constructor(readonly status: number) {
    super(`progresso: resposta ${status}`);
  }
}

/** 4xx (exceto 429) significa que o servidor recusou o dado: insistir não muda nada. Rede e 5xx voltam a tentar. */
export const isPermanentError = (err: unknown): boolean =>
  err instanceof PlaybackApiError && err.status >= 400 && err.status < 500 && err.status !== 429;

const check = (res: Response): Response => {
  if (!res.ok) throw new PlaybackApiError(res.status);
  return res;
};

/** Corpo sem `progress` (o caso comum) ou ilegível vira null: a gravação continua valendo. */
const readLinkedProgress = async (res: Response): Promise<LinkedProgressDto | null> => {
  try {
    const body = (await res.json()) as { progress?: LinkedProgressDto | null };
    return body.progress ?? null;
  } catch {
    return null;
  }
};

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

/**
 * O servidor guarda o `at` no relógio dele. A lista vem com o `now` do servidor e cada `at` volta para o relógio
 * deste aparelho; o envio leva `sentAt` para o servidor fazer a conta inversa. Assim a comparação "qual é a mais
 * nova" nunca mistura dois relógios, e um aparelho com a hora errada não joga o outro para trás.
 */
export const createPlaybackApi = (fetchFn: FetchLike = (input, init) => fetch(input, init), now: () => number = Date.now): PlaybackApi => ({
  async list(offset, limit) {
    const res = check(await fetchFn(`/api/playback?offset=${offset}&limit=${limit}`));
    const data = (await res.json()) as { entries?: unknown; now?: unknown };
    if (!Array.isArray(data.entries)) throw new PlaybackApiError(res.status);
    const entries = data.entries as RemotePosition[];
    // Servidor antigo (sem `now`): os `at` já estão no relógio de quem gravou, como antes.
    if (typeof data.now !== 'number' || !Number.isFinite(data.now)) return entries;
    const offsetMs = data.now - now();
    return entries.map((e) => ({ ...e, at: e.at - offsetMs }));
  },
  async put(key, p, opts) {
    const body = JSON.stringify({ seconds: p.seconds, duration: p.duration, at: p.at, sentAt: now(), done: p.done === true, meta: p.meta ?? null });
    const res = check(
      await fetchFn(`/api/playback/${encodeURIComponent(key)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: opts?.keepalive,
      }),
    );
    return readLinkedProgress(res);
  },
  async remove(key, opts) {
    check(await fetchFn(`/api/playback/${encodeURIComponent(key)}`, { method: 'DELETE', keepalive: opts?.keepalive }));
  },
});
