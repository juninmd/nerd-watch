import type { Database } from 'bun:sqlite';

/** `profiles.kids`: 1 para perfil infantil. Aditivo e idempotente; quem já existe segue adulto. */
export const migrateAddProfileKids = (db: Database): void => {
  const columns = db.query<{ name: string }, []>('PRAGMA table_info(profiles)').all();
  if (columns.some((c) => c.name === 'kids')) return;
  db.exec('ALTER TABLE profiles ADD COLUMN kids INTEGER NOT NULL DEFAULT 0;');
};

/** `profiles.pin_hash`: o PIN da casa fica na linha do perfil principal (hash, nunca o número). Aditivo e idempotente. */
export const migrateAddProfilePin = (db: Database): void => {
  const columns = db.query<{ name: string }, []>('PRAGMA table_info(profiles)').all();
  if (columns.some((c) => c.name === 'pin_hash')) return;
  db.exec('ALTER TABLE profiles ADD COLUMN pin_hash TEXT;');
};
