import { useSyncExternalStore } from 'react';
import { showToast } from '../app/state.ts';
import { getNowPlaying, getVideo } from './player-dock.ts';
import { subscribePlayer } from './player-events.ts';
import { createSleepTimer, type SleepTimerMinutes } from './sleep-timer.ts';

/**
 * Temporizador de sono ativo no player global. Estado no módulo (o `<video>` também é único), os controles
 * React só leem o snapshot; o tempo de parede continua correndo ao trocar de episódio ou minimizar.
 */

let version = 0;
const listeners = new Set<() => void>();
const bump = (): void => {
  version += 1;
  for (const fn of listeners) fn();
};

const timer = createSleepTimer({
  now: () => Date.now(),
  schedule: (fn, ms) => window.setTimeout(fn, ms),
  cancelSchedule: (handle) => window.clearTimeout(handle),
  onExpire: () => {
    const video = getVideo();
    if (!video) return;
    video.pause();
    showToast('Temporizador de sono: vídeo pausado');
  },
  onChange: bump,
});

// Fechar o player encerra a sessão: o temporizador não fica pendurado para um vídeo futuro.
subscribePlayer(() => {
  if (!getNowPlaying() && timer.snapshot().minutes !== null) timer.cancel();
});

export const startSleepTimer = (minutes: SleepTimerMinutes): void => {
  timer.start(minutes);
  showToast(`Temporizador de sono: pausa em ${minutes} min`);
};

/** Desligar pelo menu avisa; o encerramento do player cancela em silêncio pelo `subscribePlayer`. */
export const cancelSleepTimer = (): void => {
  if (timer.snapshot().minutes === null) return;
  timer.cancel();
  showToast('Temporizador de sono desligado');
};

/** Chamado a cada segundo pelo controle: cobre o `setTimeout` atrasado em aba em segundo plano. */
export const syncSleepTimer = (): void => timer.sync();

const subscribe = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export const useSleepTimer = (): { minutes: SleepTimerMinutes | null; remainingMs: number | null } => {
  useSyncExternalStore(
    subscribe,
    () => version,
    () => version,
  );
  const { minutes } = timer.snapshot();
  return { minutes, remainingMs: timer.remainingMs() };
};
