import { storage } from './playback-service.ts';
import { isValidSpeed, parseSpeed } from './player-seek.ts';

/** Preferências do player por navegador. O `storage` do app já tolera armazenamento bloqueado (try/catch). */

const SPEED_KEY = 'nw.player.speed';
const AUTOPLAY_KEY = 'nw.player.autoplay';
const ORDER_KEY = 'nw.player.order';

/** Ordem em que o canal é listado e enfileirado: data (mais recente é o padrão), nome, episódio lido da legenda ou duração. */
export type QueueOrder = 'newest' | 'oldest' | 'name' | 'name-desc' | 'episodes' | 'shortest' | 'longest';
const ORDERS: readonly string[] = ['newest', 'oldest', 'name', 'name-desc', 'episodes', 'shortest', 'longest'];
export const getQueueOrder = (): QueueOrder => {
  const v = storage.getItem(ORDER_KEY);
  return ORDERS.includes(v ?? '') ? (v as QueueOrder) : 'newest';
};
export const setQueueOrder = (order: QueueOrder): void => storage.setItem(ORDER_KEY, order);
/** Opções do menu de ordem, iguais na tela do canal e na fila do player. */
export const QUEUE_ORDER_OPTIONS: readonly { value: QueueOrder; label: string }[] = [
  { value: 'newest', label: 'Mais recentes primeiro' },
  { value: 'oldest', label: 'Mais antigos primeiro' },
  { value: 'episodes', label: 'Episódios (1 → N)' },
  { value: 'name', label: 'Nome (A–Z)' },
  { value: 'name-desc', label: 'Nome (Z–A)' },
  { value: 'shortest', label: 'Mais curtos primeiro' },
  { value: 'longest', label: 'Mais longos primeiro' },
];
export const getAutoplay = (): boolean => storage.getItem(AUTOPLAY_KEY) !== '0';
export const setAutoplay = (on: boolean): void => storage.setItem(AUTOPLAY_KEY, on ? '1' : '0');

export const getStoredSpeed = (): number => parseSpeed(storage.getItem(SPEED_KEY));

/** Só grava valores dentro de 0,5x–2x: a velocidade 0,25x do menu nativo fica só na sessão atual. */
export const storeSpeed = (rate: number): void => {
  if (isValidSpeed(rate)) storage.setItem(SPEED_KEY, String(rate));
};

const AUTOSKIP_KEY = 'nw.player.autoskip';
const COUNTDOWN_KEY = 'nw.player.countdown';

/** Pular abertura e recapitulação sozinho (desligado por padrão: pular sem pedir surpreende quem quer rever a cena). */
export const getAutoSkip = (): boolean => storage.getItem(AUTOSKIP_KEY) === '1';
export const setAutoSkip = (on: boolean): void => storage.setItem(AUTOSKIP_KEY, on ? '1' : '0');

export const COUNTDOWN_OPTIONS = [3, 5, 10, 15] as const;
export const DEFAULT_COUNTDOWN = 10;

/** Segundos até abrir o próximo episódio; valor fora das opções volta ao padrão. */
export const parseCountdown = (raw: string | null): number => {
  const n = Number(raw);
  return (COUNTDOWN_OPTIONS as readonly number[]).includes(n) ? n : DEFAULT_COUNTDOWN;
};
export const getCountdownSeconds = (): number => parseCountdown(storage.getItem(COUNTDOWN_KEY));
export const setCountdownSeconds = (seconds: number): void => storage.setItem(COUNTDOWN_KEY, String(parseCountdown(String(seconds))));
