/**
 * PIN da casa no cliente, sem DOM: se ele existe e o que já foi digitado nesta aba. O servidor confere o PIN em
 * toda mudança de perfil; aqui ele só evita perguntar de novo a cada clique.
 */
import type { Profile } from './profile.ts';

export const PIN_HEADER = 'X-NW-Pin';
const PIN_RE = /^\d{4,8}$/;

let pinSet = false;
let unlocked: string | null = null;

export const setPinKnown = (set: boolean): void => {
  pinSet = set;
  if (!set) unlocked = null;
};
export const housePinSet = (): boolean => pinSet;
export const rememberPin = (pin: string | null): void => {
  unlocked = pin;
};
export const unlockedPin = (): string | null => unlocked;
export const pinHeaders = (): Record<string, string> => (unlocked ? { [PIN_HEADER]: unlocked } : {});
export const validPin = (raw: string): boolean => PIN_RE.test(raw);

/** Sair de um perfil infantil para um que não é infantil pede o PIN, quando a casa tem um. */
export const needsPinToSwitch = (profiles: readonly Profile[], from: string, to: string): boolean => {
  if (!pinSet || from === to) return false;
  const current = profiles.find((p) => p.id === from);
  const target = profiles.find((p) => p.id === to);
  return current?.kids === true && target?.kids !== true;
};
