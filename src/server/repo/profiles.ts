import type { Database } from 'bun:sqlite';
import { hasControlChar } from '../lib/text-guards.ts';
import { ValidationError } from '../lib/validation-error.ts';
import { DEFAULT_PROFILE } from '../profiles/context.ts';

/** Perfis da casa. O principal (`default`) sempre existe e não pode ser apagado: é dono do que já havia antes. */

export interface ProfileRow {
  id: string;
  name: string;
  created_at: string;
}

/** Cinco perfis por casa: o bastante para uma família e pouco para a tela de escolha virar rolagem. */
export const MAX_PROFILES = 5;
const NAME_MAX = 30;

export interface ProfileInput {
  name: string;
}

/** Valida o nome: 1 a 30 caracteres, sem caractere de controle. Lança `ValidationError`. A cor do avatar sai do nome. */
export const parseProfileInput = (raw: Record<string, unknown>): ProfileInput => {
  const name = typeof raw.name === 'string' ? raw.name.trim() : '';
  if (!name || name.length > NAME_MAX || hasControlChar(name)) throw new ValidationError(`nome do perfil precisa ter de 1 a ${NAME_MAX} caracteres`);
  return { name };
};

/** O principal primeiro, depois na ordem em que foram criados. */
export const listProfileRows = (db: Database): ProfileRow[] =>
  db.query<ProfileRow, [string]>('SELECT * FROM profiles ORDER BY id <> ?, created_at, id').all(DEFAULT_PROFILE);

export const profileExists = (db: Database, id: string): boolean => db.query('SELECT 1 FROM profiles WHERE id = ?').get(id) !== null;

export class ProfileLimitError extends Error {}

export const createProfile = (db: Database, input: ProfileInput): ProfileRow =>
  db.transaction((): ProfileRow => {
    const count = db.query<{ n: number }, []>('SELECT COUNT(*) n FROM profiles').get()?.n ?? 0;
    if (count >= MAX_PROFILES) throw new ProfileLimitError(`a casa já tem ${MAX_PROFILES} perfis`);
    const row: ProfileRow = {
      // Id curto e sem significado: vai em cabeçalho e em chave de armazenamento, nunca o nome da pessoa.
      id: crypto.randomUUID().slice(0, 8),
      name: input.name,
      created_at: new Date().toISOString(),
    };
    db.query('INSERT INTO profiles (id, name, created_at) VALUES (?, ?, ?)').run(row.id, row.name, row.created_at);
    return row;
  })();

export const renameProfile = (db: Database, id: string, input: ProfileInput): ProfileRow | null => {
  const current = db.query<ProfileRow, [string]>('SELECT * FROM profiles WHERE id = ?').get(id);
  if (!current) return null;
  const next: ProfileRow = { ...current, name: input.name };
  db.query('UPDATE profiles SET name = ? WHERE id = ?').run(next.name, id);
  return next;
};

/**
 * Apaga o perfil e tudo que é só dele: lista e posições saem pelo CASCADE; o histórico, que não tem FK (ALTER não
 * permite), sai à mão na mesma transação. O principal não sai. Devolve se apagou.
 */
export const deleteProfile = (db: Database, id: string): boolean => {
  if (id === DEFAULT_PROFILE) return false;
  return db.transaction((): boolean => {
    db.query('DELETE FROM library_history WHERE profile_id = ?').run(id);
    return db.query('DELETE FROM profiles WHERE id = ?').run(id).changes > 0;
  })();
};
