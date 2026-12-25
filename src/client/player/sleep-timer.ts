/**
 * Temporizador de sono do player: estado puro (sem DOM, sem timers globais) com relógio e agenda injetados.
 * Conta tempo de parede, então continua valendo ao trocar de episódio ou minimizar o player.
 */

export const SLEEP_TIMER_MINUTES = [15, 30, 45, 60, 90] as const;
export type SleepTimerMinutes = (typeof SLEEP_TIMER_MINUTES)[number];

export const isSleepTimerMinutes = (value: number): value is SleepTimerMinutes =>
  (SLEEP_TIMER_MINUTES as readonly number[]).includes(value);

export interface SleepTimerSnapshot {
  minutes: SleepTimerMinutes | null;
  endsAt: number | null;
}

export interface SleepTimerDeps {
  now(): number;
  schedule(fn: () => void, ms: number): number;
  cancelSchedule(handle: number): void;
  onExpire(): void;
  onChange(): void;
}

export interface SleepTimerController {
  start(minutes: SleepTimerMinutes): void;
  cancel(): void;
  /** Expira agora se o relógio já passou do fim (aba em segundo plano atrasa o `setTimeout`). */
  sync(): void;
  snapshot(): SleepTimerSnapshot;
  remainingMs(): number | null;
}

export const createSleepTimer = (deps: SleepTimerDeps): SleepTimerController => {
  let minutes: SleepTimerMinutes | null = null;
  let endsAt: number | null = null;
  let handle: number | null = null;

  const unschedule = (): void => {
    if (handle !== null) {
      deps.cancelSchedule(handle);
      handle = null;
    }
  };

  const expire = (): void => {
    unschedule();
    minutes = null;
    endsAt = null;
    deps.onExpire();
    deps.onChange();
  };

  const onTimeout = (): void => {
    handle = null;
    if (endsAt === null) return;
    const left = endsAt - deps.now();
    if (left > 0) {
      handle = deps.schedule(onTimeout, left);
      return;
    }
    expire();
  };

  return {
    start(next) {
      if (!isSleepTimerMinutes(next)) return;
      unschedule();
      minutes = next;
      endsAt = deps.now() + next * 60_000;
      handle = deps.schedule(onTimeout, next * 60_000);
      deps.onChange();
    },
    cancel() {
      if (minutes === null) return;
      unschedule();
      minutes = null;
      endsAt = null;
      deps.onChange();
    },
    sync() {
      if (endsAt !== null && deps.now() >= endsAt) expire();
    },
    snapshot: () => ({ minutes, endsAt }),
    remainingMs() {
      if (endsAt === null) return null;
      return Math.max(0, endsAt - deps.now());
    },
  };
};

/** Rótulo curto do menu ("15 min"). */
export const sleepTimerOptionLabel = (minutes: SleepTimerMinutes): string => `${minutes} min`;

/**
 * Tempo restante como relógio `mm:ss`. Arredonda para cima: com 29 min e 59,2 s ainda restam 30:00,
 * e o visor só chega a 00:00 no instante em que o temporizador dispara.
 */
export const formatSleepRemaining = (ms: number): string => {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
};
