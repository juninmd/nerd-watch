import type { Database } from 'bun:sqlite';
import { importWatched } from './import.ts';

/**
 * Reimporta do Trakt de tempos em tempos (o "periodic import" do Yamtrack). Desligado por padrão: só liga com
 * `TRAKT_AUTO_IMPORT_HOURS`. A importação já é idempotente, então rodar de novo só grava o que mudou no Trakt.
 */
const FIRST_RUN_DELAY_MS = 2 * 60_000;

export interface AutoImportDeps {
  db: () => Promise<Database>;
  run?: typeof importWatched;
  log: (line: string) => void;
}

/** Uma rodada. Falha (sem conexão, Trakt fora) vira uma linha de log, sem token nem corpo de resposta. */
let inFlight = false;
export const runTraktAutoImport = async ({ db, run = importWatched, log }: AutoImportDeps): Promise<void> => {
  if (inFlight) return;
  inFlight = true;
  try {
    const counts = await run(await db());
    log(`[trakt] reimportação automática: ${JSON.stringify(counts)}`);
  } catch (err) {
    log(`[trakt] reimportação automática falhou (${err instanceof Error ? err.name : 'erro'})`);
  } finally {
    inFlight = false;
  }
};

export const startTraktAutoImport = (hours: number, deps: AutoImportDeps): (() => void) => {
  if (hours <= 0) return () => {};
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopped = false;
  const schedule = (ms: number) => {
    if (stopped) return;
    timer = setTimeout(() => void runTraktAutoImport(deps).then(() => schedule(hours * 3_600_000)), ms);
    timer.unref();
  };
  schedule(FIRST_RUN_DELAY_MS);
  return () => {
    stopped = true;
    if (timer) clearTimeout(timer);
  };
};
