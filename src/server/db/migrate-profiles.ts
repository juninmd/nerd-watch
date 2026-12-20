import type { Database } from 'bun:sqlite';
import { DEFAULT_PROFILE } from '../profiles/context.ts';

/**
 * Perfis da casa: cada pessoa tem a própria lista (status, nota, progresso), histórico e posições de reprodução.
 * O que já existia passa inteiro para o perfil principal (`default`), sem perder nada.
 *
 * Idempotente: cada passo só roda se a coluna `profile_id` ainda não existe na tabela.
 *
 * Rollback (só se precisar voltar a versão): apague os perfis extras (`DELETE FROM profiles WHERE id <> 'default'`,
 * o CASCADE limpa a lista deles; histórico e posições saem com `DELETE ... WHERE profile_id <> 'default'`) e recrie
 * `library_entries` com `title_id ... UNIQUE` e `playback_positions` com `key PRIMARY KEY`, copiando as linhas.
 */

const hasColumn = (db: Database, table: string, column: string): boolean =>
  db.query<{ name: string }, []>(`PRAGMA table_info(${table})`).all().some((c) => c.name === column);

const columnsOf = (db: Database, table: string): string[] =>
  db.query<{ name: string }, []>(`PRAGMA table_info(${table})`).all().map((c) => c.name);

export const PROFILES_SCHEMA = `
CREATE TABLE IF NOT EXISTS profiles (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);`;

/**
 * `library_entries.title_id` era UNIQUE: com perfis, o mesmo título pode estar na lista de duas pessoas. SQLite não
 * troca restrição com ALTER, então a tabela é recriada (mesmo truque de `migrateAddTelegramSource`: a nova nasce
 * com nome temporário e é ela que ganha o nome final, para as FKs de outras tabelas continuarem certas).
 */
const rebuildLibraryEntries = (db: Database): void => {
  const row = db.query<{ sql: string }, []>("SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'library_entries'").get();
  if (!row) return;
  const cols = columnsOf(db, 'library_entries');
  // A definição atual inteira (com as colunas que migrações antigas acrescentaram), só sem o UNIQUE de title_id.
  const unique = /title_id\s+TEXT\s+NOT\s+NULL\s+UNIQUE/i;
  // Se a definição não tiver a forma conhecida, para aqui: recriar sem tirar o UNIQUE deixaria a migração marcada
  // como feita e o segundo perfil nunca conseguiria guardar um título que o primeiro já tem.
  if (!unique.test(row.sql)) throw new Error('migração de perfis: definição de library_entries inesperada, nada foi alterado');
  const body = row.sql
    .replace(/^CREATE TABLE\s+"?library_entries"?\s*\(/i, '')
    .replace(/\)\s*$/, '')
    .replace(unique, 'title_id TEXT NOT NULL');
  db.exec(`
    CREATE TABLE library_entries_new (
      ${body},
      profile_id TEXT NOT NULL DEFAULT '${DEFAULT_PROFILE}' REFERENCES profiles(id) ON DELETE CASCADE,
      UNIQUE (profile_id, title_id)
    );
  `);
  const list = cols.join(', ');
  db.exec(`INSERT INTO library_entries_new (${list}) SELECT ${list} FROM library_entries`);
  db.exec('DROP TABLE library_entries');
  db.exec('ALTER TABLE library_entries_new RENAME TO library_entries');
};

/** A chave da posição continua a do vídeo; quem assistiu entra na chave primária. */
const rebuildPlaybackPositions = (db: Database): void => {
  db.exec(`
    CREATE TABLE playback_positions_new (
      profile_id TEXT NOT NULL DEFAULT '${DEFAULT_PROFILE}' REFERENCES profiles(id) ON DELETE CASCADE,
      key TEXT NOT NULL,
      seconds REAL NOT NULL,
      duration REAL,
      at INTEGER NOT NULL,
      done INTEGER NOT NULL DEFAULT 0,
      meta TEXT,
      PRIMARY KEY (profile_id, key)
    );
  `);
  db.exec(`INSERT INTO playback_positions_new (key, seconds, duration, at, done, meta)
           SELECT key, seconds, duration, at, done, meta FROM playback_positions`);
  db.exec('DROP TABLE playback_positions');
  db.exec('ALTER TABLE playback_positions_new RENAME TO playback_positions');
};

export const migrateProfiles = (db: Database): void => {
  db.exec(PROFILES_SCHEMA);
  db.query("INSERT OR IGNORE INTO profiles (id, name, created_at) VALUES (?, 'Principal', ?)").run(
    DEFAULT_PROFILE,
    new Date().toISOString(),
  );
  const entries = !hasColumn(db, 'library_entries', 'profile_id');
  const positions = !hasColumn(db, 'playback_positions', 'profile_id');
  const history = !hasColumn(db, 'library_history', 'profile_id');
  if (entries || positions) {
    db.exec('PRAGMA foreign_keys = OFF;');
    try {
      db.transaction(() => {
        if (entries) rebuildLibraryEntries(db);
        if (positions) rebuildPlaybackPositions(db);
      })();
    } finally {
      db.exec('PRAGMA foreign_keys = ON;');
    }
  }
  // Histórico não tem restrição a trocar: basta a coluna (sem FK, porque ALTER não aceita REFERENCES com default).
  if (history) db.exec(`ALTER TABLE library_history ADD COLUMN profile_id TEXT NOT NULL DEFAULT '${DEFAULT_PROFILE}'`);
  // Os índices da tabela antiga saem com ela; os de leitura por perfil entram aqui.
  db.exec(`
    CREATE INDEX IF NOT EXISTS idx_library_status ON library_entries(watch_status);
    CREATE INDEX IF NOT EXISTS idx_library_profile_status ON library_entries(profile_id, watch_status, updated_at DESC);
    CREATE INDEX IF NOT EXISTS idx_library_title ON library_entries(title_id);
    CREATE INDEX IF NOT EXISTS idx_library_history_profile ON library_history(profile_id, at);
    CREATE INDEX IF NOT EXISTS idx_playback_at ON playback_positions(profile_id, at);
  `);
};
