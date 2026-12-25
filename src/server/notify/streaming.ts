import type { Database } from 'bun:sqlite';
import { todayIso } from '../lib/date.ts';
import { markNotificationSent, sentKeys } from '../repo/notifications.ts';
import type { MediaType, TitleRow } from '../types.ts';
import { buildStreamingMessage } from './message.ts';
import type { NotifySink } from './sinks.ts';

/** Teto de títulos por rodada: cada um custa uma chamada à TMDB (com cache), então o limite protege a cota. */
export const STREAMING_BATCH = 40;
const INTERVAL_MS = 6 * 3_600_000;

export interface StreamingDeps {
  db: Database;
  sinks: readonly NotifySink[];
  /** Serviços de assinatura (flatrate) do título na região configurada. */
  services: (mediaType: MediaType, tmdbId: number) => Promise<string[] | null>;
  now: () => Date;
  log: (line: string) => void;
  signal?: AbortSignal;
}

const listWanted = (db: Database): TitleRow[] =>
  db
    .query<TitleRow, []>(
      // Qualquer pessoa da casa que queira ver conta; o título aparece uma vez só, pela data do primeiro "quero ver".
      `SELECT t.* FROM library_entries le JOIN titles t ON t.id = le.title_id
       WHERE t.source = 'tmdb' AND le.watch_status = 'want' GROUP BY t.id ORDER BY MIN(le.added_at), t.id`,
    )
    .all();

/** Janela que gira a cada rodada: com mais de STREAMING_BATCH títulos, todos acabam sendo vistos. */
const windowOf = (all: TitleRow[], now: Date): TitleRow[] => {
  if (all.length <= STREAMING_BATCH) return all;
  const round = Math.floor(now.getTime() / INTERVAL_MS);
  const start = (round * STREAMING_BATCH) % all.length;
  return [...all, ...all].slice(start, start + STREAMING_BATCH);
};

const baseKey = (mediaType: string, id: string): string => `streaming-base:${mediaType}:${id}`;
const serviceKey = (mediaType: string, id: string, service: string): string => `streaming:${mediaType}:${id}:${service.toLowerCase()}`;

/**
 * Avisa quando um título "quero ver" aparece num serviço de assinatura. Na primeira vez que vê o título só
 * registra o que já estava lá (senão a primeira rodada despejaria um aviso por título já disponível); depois,
 * cada serviço novo vira um aviso. Se todos os destinos falham, nada é marcado e a próxima rodada tenta de novo.
 */
export const runStreamingTick = async (deps: StreamingDeps): Promise<number> => {
  if (deps.sinks.length === 0) return 0;
  const signal = deps.signal ?? new AbortController().signal;
  let sent = 0;
  const wanted = windowOf(listWanted(deps.db), deps.now()).filter((t) => /^\d+$/.test(t.source_id));
  for (const t of wanted) {
    if (signal.aborted) break;
    const services = await deps.services(t.media_type, Number(t.source_id)).catch(() => null); // null: sem dados confiáveis
    if (!services) continue;
    const unique = [...new Map(services.map((x) => [x.toLowerCase(), x])).values()];
    const keys = unique.map((s) => serviceKey(t.media_type, t.source_id, s));
    const known = sentKeys(deps.db, [baseKey(t.media_type, t.source_id), ...keys]);
    const nowIso = deps.now().toISOString();
    if (!known.has(baseKey(t.media_type, t.source_id))) {
      for (const k of keys) markNotificationSent(deps.db, k, nowIso);
      markNotificationSent(deps.db, baseKey(t.media_type, t.source_id), nowIso);
      continue;
    }
    const fresh = unique.filter((_, i) => !known.has(keys[i] as string));
    if (fresh.length === 0) continue;
    const message = buildStreamingMessage(t.title, todayIso(deps.now()), fresh);
    const outcomes = await Promise.allSettled(deps.sinks.map((sink) => sink.send(message, signal)));
    if (!outcomes.some((o) => o.status === 'fulfilled')) {
      deps.log(`[notify] aviso de streaming não entregue (${t.media_type}:${t.source_id})`);
      continue;
    }
    for (const s of fresh) markNotificationSent(deps.db, serviceKey(t.media_type, t.source_id, s), nowIso);
    sent += 1;
  }
  return sent;
};

const FIRST_DELAY_MS = 5 * 60_000;

export const startStreamingWatch = (deps: StreamingDeps): (() => void) => {
  const controller = new AbortController();
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const schedule = (ms: number): void => {
    if (stopped) return;
    timer = setTimeout(() => {
      runStreamingTick({ ...deps, signal: controller.signal })
        .catch((err: unknown) => deps.log(`[notify] streaming interrompido: ${err instanceof Error ? err.name : 'erro'}`))
        .finally(() => schedule(INTERVAL_MS));
    }, ms);
    timer.unref();
  };
  schedule(FIRST_DELAY_MS);
  return () => {
    stopped = true;
    controller.abort();
    if (timer) clearTimeout(timer);
  };
};
