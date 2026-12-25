import type { Database } from 'bun:sqlite';
import { ValidationError } from '../lib/validation-error.ts';
import { DEFAULT_PROFILE } from './context.ts';

/**
 * PIN da casa: protege sair do perfil infantil e mexer nos perfis. Fica como hash (argon2id) na linha do perfil
 * principal; o número nunca é guardado nem devolvido. É uma trava de casa, como os perfis: não é login.
 */
export const PIN_HEADER = 'X-NW-Pin';
const PIN_RE = /^\d{4,8}$/;

export const parsePin = (raw: unknown): string => {
  if (typeof raw !== 'string' || !PIN_RE.test(raw)) throw new ValidationError('o PIN precisa ter de 4 a 8 números');
  return raw;
};

const hashOf = (db: Database): string | null =>
  db.query<{ pin_hash: string | null }, [string]>('SELECT pin_hash FROM profiles WHERE id = ?').get(DEFAULT_PROFILE)?.pin_hash ?? null;

export const housePinSet = (db: Database): boolean => hashOf(db) !== null;

export const setHousePin = async (db: Database, pin: string | null): Promise<void> => {
  const hash = pin === null ? null : await Bun.password.hash(pin, { algorithm: 'argon2id' });
  db.query('UPDATE profiles SET pin_hash = ? WHERE id = ?').run(hash, DEFAULT_PROFILE);
};

/** Sem PIN configurado, qualquer valor passa. Com PIN, só o certo. */
export const pinMatches = async (db: Database, pin: string | undefined): Promise<boolean> => {
  const hash = hashOf(db);
  if (hash === null) return true;
  if (!pin || !PIN_RE.test(pin)) return false;
  return Bun.password.verify(pin, hash);
};

/** Cinco erros por minuto, para a casa toda: chutar 4 dígitos vira trabalho de horas. */
const WINDOW_MS = 60_000;
const MAX_FAILS = 5;
let fails: number[] = [];

export const pinLockedOut = (now = Date.now()): boolean => {
  fails = fails.filter((t) => now - t < WINDOW_MS);
  return fails.length >= MAX_FAILS;
};

export const notePinFailure = (now = Date.now()): void => {
  fails.push(now);
};

export const resetPinFailuresForTests = (): void => {
  fails = [];
};
