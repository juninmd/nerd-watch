import type { Database } from 'bun:sqlite';
import { hasControlChar } from '../lib/text-guards.ts';
import { ValidationError } from '../lib/validation-error.ts';
import { DEFAULT_PROFILE } from '../profiles/context.ts';

/** Perfis da casa. O principal (`default`) sempre existe e não pode ser apagado: é dono do que já havia antes. */

export interface ProfileRow {
  id: string;
  name: string;
  created_at: string;
  /** 1 = perfil infantil (busca só com títulos de família e infantis). */
  kids: number;
}

/** Cinco perfis por casa: o bastante para uma família e pouco para a tela de escolha virar rolagem. */
export const MAX_PROFILES = 5;
const NAME_MAX = 30;

export interface ProfileInput {
  name: string;
  /** Ausente = não muda (no PATCH) ou adulto (na criação). */
  kids?: boolean;
}

const parseName = (raw: unknown): string => {
  const name = typeof raw === 'string' ? raw.trim() : '';
  if (!name || name.length > NAME_MAX || hasControlChar(name)) throw new ValidationError(`nome do perfil precisa ter de 1 a ${NAME_MAX} caracteres`);
  return name;
};

const parseKids = (raw: unknown): boolean | undefined => {
  if (raw !== undefined && typeof raw !== 'boolean') throw new ValidationError('kids precisa ser true ou false');
  return raw;
};

/** Valida o nome: 1 a 30 caracteres, sem caractere de controle. Lança `ValidationError`. A cor do avatar sai do nome. */
export const parseProfileInput = (raw: Record<string, unknown>): ProfileInput => {
  const name = parseName(raw.name);
  const kids = parseKids(raw.kids);
  return kids === undefined ? { name } : { name, kids };
};

/** No PATCH cada campo é opcional, mas pelo menos um vem. */
export const parseProfilePatch = (raw: Record<string, unknown>): Partial<ProfileInput> => {
  if (raw.name === undefined && raw.kids === undefined) throw new ValidationError('mande name ou kids');
  const kids = parseKids(raw.kids);
  return { ...(raw.name === undefined ? {} : { name: parseName(raw.name) }), ...(kids === undefined ? {} : { kids }) };
};

/** O principal primeiro, depois na ordem em que foram criados. */
export const listProfileRows = (db: Database): ProfileRow[] =>
  db.query<ProfileRow, [string]>('SELECT id, name, created_at, kids FROM profiles ORDER BY id <> ?, created_at, id').all(DEFAULT_PROFILE);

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
      kids: input.kids ? 1 : 0,
    };
    db.query('INSERT INTO profiles (id, name, created_at, kids) VALUES (?, ?, ?, ?)').run(row.id, row.name, row.created_at, row.kids);
    return row;
  })();

export const renameProfile = (db: Database, id: string, input: Partial<ProfileInput>): ProfileRow | null => {
  const current = db.query<ProfileRow, [string]>('SELECT id, name, created_at, kids FROM profiles WHERE id = ?').get(id);
  if (!current) return null;
  const next: ProfileRow = { ...current, name: input.name ?? current.name, kids: input.kids === undefined ? current.kids : input.kids ? 1 : 0 };
  db.query('UPDATE profiles SET name = ?, kids = ? WHERE id = ?').run(next.name, next.kids, id);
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
