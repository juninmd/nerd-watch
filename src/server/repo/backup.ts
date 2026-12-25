import { parseStoredTags } from '../../shared/tags.ts';
import type { Database } from 'bun:sqlite';
import {
  LIBRARY_HISTORY_KINDS,
  type EpisodeRow,
  type LibraryEntryRow,
  type LibraryHistoryRow,
  type SeasonRow,
  type TelegramChannelRow,
  type TelegramItemRow,
  type TitleRow,
  WATCH_STATUSES,
} from '../types.ts';
import { DEFAULT_PROFILE, PROFILE_ID_RE, withProfile } from '../profiles/context.ts';
import { listProfileRows, MAX_PROFILES, parseProfileInput, type ProfileRow } from './profiles.ts';
import { InvalidPlaybackError, PLAYBACK_MAX_ROWS, type PlaybackEntry, listPlaybackEntries, parsePlaybackEntry, upsertPlaybackEntry } from './playback.ts';
import { type ListItemRow, type ListsBackupFields, importListsBackup, validateListsBackup } from './backup-lists.ts';
import type { ListRow } from './lists.ts';
import type { SavedViewRow } from './saved-views.ts';
import { ValidationError } from '../lib/validation-error.ts';
import { rowProblems } from './backup-schema.ts';

export interface BackupData extends ListsBackupFields {
  version: 1;
  exportedAt: string;
  titles: TitleRow[];
  seasons: SeasonRow[];
  episodes: EpisodeRow[];
  libraryEntries: LibraryEntryRow[];
  telegramChannels?: TelegramChannelRow[];
  telegramItems?: TelegramItemRow[];
  /** Opcional: backups anteriores a esta tabela não têm o campo (e as entradas, o `rewatch_count`). */
  /** Posições de todas as pessoas da casa; `profile_id` ausente (backup antigo) vai para o perfil principal. */
  playbackPositions?: Array<PlaybackEntry & { profile_id?: string }>;
  /** Perfis da casa (backups antigos não têm: tudo volta para o principal). */
  profiles?: ProfileRow[];
  libraryHistory?: LibraryHistoryRow[];
}

export class InvalidBackupError extends Error {}

export const exportBackup = (db: Database): BackupData => ({
  version: 1,
  exportedAt: new Date().toISOString(),
  titles: db.query<TitleRow, []>('SELECT * FROM titles').all(),
  seasons: db.query<SeasonRow, []>('SELECT * FROM seasons').all(),
  episodes: db.query<EpisodeRow, []>('SELECT * FROM episodes').all(),
  libraryEntries: db.query<LibraryEntryRow, []>('SELECT * FROM library_entries').all(),
  telegramChannels: db.query<TelegramChannelRow, []>('SELECT * FROM telegram_channels').all(),
  telegramItems: db.query<TelegramItemRow, []>('SELECT * FROM telegram_items').all(),
  // O backup é da casa inteira: cada pessoa com a própria lista, histórico e posições.
  profiles: listProfileRows(db),
  playbackPositions: listProfileRows(db).flatMap((p) =>
    withProfile(p.id, () => listPlaybackEntries(db, PLAYBACK_MAX_ROWS, 0)).map((e) => ({ ...e, profile_id: p.id })),
  ),
  libraryHistory: db.query<LibraryHistoryRow, []>('SELECT * FROM library_history').all(),
  lists: db.query<ListRow, []>('SELECT * FROM lists').all(),
  listItems: db.query<ListItemRow, []>('SELECT list_id, title_id, position, added_at FROM list_items').all(),
  savedViews: db.query<SavedViewRow, []>('SELECT * FROM saved_views').all(),
});

const isPlainObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

const MAX_REPORTED_PROBLEMS = 20;

/** O schema aceita nota 99 ou texto no lugar de número: o que as rotas recusam, o backup também recusa, dizendo a linha. */
const entryProblems = (entry: Record<string, unknown>, index: number): string[] => {
  const intUpTo = (max: number) => (v: unknown): boolean => v === undefined || v === null || (Number.isSafeInteger(v) && (v as number) >= 0 && (v as number) <= max);
  const text = (v: unknown): boolean => typeof v === 'string' && v !== '';
  const rules: Record<string, (v: unknown) => boolean> = {
    id: text,
    title_id: text,
    watch_status: (v) => (WATCH_STATUSES as readonly unknown[]).includes(v),
    rating: intUpTo(10),
    current_season: intUpTo(999),
    current_episode: intUpTo(9999),
  };
  const problems = Object.entries(rules).flatMap(([field, ok]) => (ok(entry[field]) ? [] : [`libraryEntries[${index}].${field}: valor inválido`]));
  const count = entry.rewatch_count;
  if (count !== undefined && (!Number.isSafeInteger(count) || (count as number) < 0)) problems.push(`libraryEntries[${index}]: rewatch_count deve ser um inteiro não negativo`);
  return problems;
};

export const validateBackup = (data: unknown): BackupData => {
  if (!isPlainObject(data) || data.version !== 1) throw new InvalidBackupError('formato de backup inválido ou versão incompatível');
  for (const key of ['titles', 'seasons', 'episodes', 'libraryEntries']) {
    const list = data[key];
    if (!Array.isArray(list)) throw new InvalidBackupError(`campo "${key}" ausente ou inválido`);
    if (list.some((row) => !isPlainObject(row))) throw new InvalidBackupError(`campo "${key}" contém entrada inválida`);
  }
  if (data.telegramChannels !== undefined) {
    if (!Array.isArray(data.telegramChannels) || data.telegramChannels.some((row) => !isPlainObject(row))) {
      throw new InvalidBackupError('campo "telegramChannels" inválido');
    }
  }
  if (data.telegramItems !== undefined) {
    if (!Array.isArray(data.telegramItems) || data.telegramItems.some((row) => !isPlainObject(row))) {
      throw new InvalidBackupError('campo "telegramItems" inválido');
    }
  }
  const rows = (key: string) => (Array.isArray(data[key]) ? (data[key] as Record<string, unknown>[]) : []);
  const problems = [
    ...['titles', 'seasons', 'episodes', 'telegramChannels', 'telegramItems'].flatMap((key) => rowProblems(key, rows(key))),
    ...(data.libraryEntries as Record<string, unknown>[]).flatMap(entryProblems),
  ];
  if (problems.length > 0) {
    const rest = problems.length - MAX_REPORTED_PROBLEMS;
    throw new InvalidBackupError(`${problems.slice(0, MAX_REPORTED_PROBLEMS).join('; ')}${rest > 0 ? `; e mais ${rest}` : ''}`);
  }
  if (data.libraryHistory !== undefined) {
    if (!Array.isArray(data.libraryHistory)) throw new InvalidBackupError('campo "libraryHistory" inválido');
    for (const row of data.libraryHistory as unknown[]) {
      if (!isPlainObject(row)) throw new InvalidBackupError('libraryHistory: entrada inválida');
      const kind = row.kind;
      if (typeof kind !== 'string' || !(LIBRARY_HISTORY_KINDS as readonly string[]).includes(kind)) {
        throw new InvalidBackupError('libraryHistory: tipo de evento desconhecido');
      }
    }
  }
  if (data.profiles !== undefined) {
    // Mesmas regras de quem cria pela tela: o nome passa pelo mesmo validador, e a casa tem no máximo MAX_PROFILES.
    const valid = (row: unknown): boolean => {
      if (!isPlainObject(row) || typeof row.id !== 'string' || !PROFILE_ID_RE.test(row.id) || typeof row.created_at !== 'string') return false;
      try {
        parseProfileInput({ name: (row as Record<string, unknown>).name });
        return true;
      } catch {
        return false;
      }
    };
    if (!Array.isArray(data.profiles) || data.profiles.length > MAX_PROFILES || !data.profiles.every(valid)) {
      throw new InvalidBackupError('campo "profiles" inválido');
    }
  }
  if (data.playbackPositions !== undefined) {
    if (!Array.isArray(data.playbackPositions)) throw new InvalidBackupError('campo "playbackPositions" inválido');
    // Valida tudo antes de abrir a transação: uma linha ruim não pode deixar o import pela metade.
    for (const row of data.playbackPositions as unknown[]) {
      try {
        parsePlaybackEntry((row as { key?: unknown } | null)?.key, row);
      } catch (err) {
        if (err instanceof InvalidPlaybackError) throw new InvalidBackupError(`playbackPositions: ${err.message}`);
        throw err;
      }
    }
  }
  try {
    validateListsBackup(data);
  } catch (err) {
    if (err instanceof ValidationError) throw new InvalidBackupError(`listas: ${err.message}`);
    throw err;
  }
  return data as unknown as BackupData;
};

export interface ImportCounts {
  titles: number;
  seasons: number;
  episodes: number;
  libraryEntries: number;
  libraryHistory: number;
  lists: number;
  savedViews: number;
}

/** Restaura o dump preservando os IDs originais. `ON CONFLICT DO UPDATE` (não `OR REPLACE`) porque `OR REPLACE`
 *  apaga a linha em conflito antes de reinserir, cascateando `ON DELETE CASCADE` e destruindo temporadas/episódios/
 *  entrada de biblioteca criados depois do backup. */
export const importBackup = (db: Database, backup: BackupData): ImportCounts => {
  const insertTitle = db.query(
    `INSERT INTO titles (id, source, source_id, media_type, title, original_title, overview, poster_path, backdrop_path, release_date, vote_average, created_at, metadata_status, metadata_refreshed_at, genres, runtime_minutes)
     VALUES ($id, $source, $source_id, $media_type, $title, $original_title, $overview, $poster_path, $backdrop_path, $release_date, $vote_average, $created_at, $metadata_status, $metadata_refreshed_at, $genres, $runtime_minutes)
     ON CONFLICT (id) DO UPDATE SET
       source = excluded.source, source_id = excluded.source_id, media_type = excluded.media_type, title = excluded.title,
       original_title = excluded.original_title, overview = excluded.overview, poster_path = excluded.poster_path,
       backdrop_path = excluded.backdrop_path, release_date = excluded.release_date, vote_average = excluded.vote_average,
       created_at = excluded.created_at, metadata_status = excluded.metadata_status,
       metadata_refreshed_at = excluded.metadata_refreshed_at, genres = excluded.genres,
       runtime_minutes = excluded.runtime_minutes`,
  );
  const insertSeason = db.query(
    `INSERT INTO seasons (id, title_id, season_number, name, overview, air_date, poster_path)
     VALUES ($id, $title_id, $season_number, $name, $overview, $air_date, $poster_path)
     ON CONFLICT (id) DO UPDATE SET
       title_id = excluded.title_id, season_number = excluded.season_number, name = excluded.name,
       overview = excluded.overview, air_date = excluded.air_date, poster_path = excluded.poster_path`,
  );
  const insertEpisode = db.query(
    `INSERT INTO episodes (id, season_id, episode_number, name, overview, air_date, runtime, still_path)
     VALUES ($id, $season_id, $episode_number, $name, $overview, $air_date, $runtime, $still_path)
     ON CONFLICT (id) DO UPDATE SET
       season_id = excluded.season_id, episode_number = excluded.episode_number, name = excluded.name,
       overview = excluded.overview, air_date = excluded.air_date, runtime = excluded.runtime, still_path = excluded.still_path`,
  );
  const insertLibraryEntry = db.query(
    `INSERT INTO library_entries (id, profile_id, title_id, watch_status, rating, notes, current_season, current_episode, rewatch_count, tags, added_at, updated_at)
     VALUES ($id, $profile_id, $title_id, $watch_status, $rating, $notes, $current_season, $current_episode, $rewatch_count, $tags, $added_at, $updated_at)
     ON CONFLICT (id) DO UPDATE SET
       profile_id = excluded.profile_id, title_id = excluded.title_id, watch_status = excluded.watch_status, rating = excluded.rating, notes = excluded.notes,
       current_season = excluded.current_season, current_episode = excluded.current_episode, rewatch_count = excluded.rewatch_count, tags = excluded.tags,
       added_at = excluded.added_at, updated_at = excluded.updated_at`,
  );
  // Histórico é só de acréscimo: reimportar o mesmo evento (mesmo id) não duplica.
  const insertLibraryHistory = db.query(
    `INSERT INTO library_history (id, profile_id, title_id, kind, at, detail)
     VALUES ($id, $profile_id, $title_id, $kind, $at, $detail)
     ON CONFLICT (id) DO NOTHING`,
  );

  const insertTelegramChannel = db.query(
    `INSERT INTO telegram_channels (id, mode, handle, cursor, created_at)
     VALUES ($id, $mode, $handle, $cursor, $created_at)
     ON CONFLICT (id) DO UPDATE SET
       mode = excluded.mode, handle = excluded.handle, cursor = excluded.cursor, created_at = excluded.created_at`,
  );
  const insertTelegramItem = db.query(
    `INSERT INTO telegram_items (id, channel_id, message_id, caption, duration_seconds, thumbnail_url, posted_at, file_ref, width, height, supports_streaming, file_name, topic_id, title_id, season_number, episode_number, episode_end, link_status, link_source, link_confidence)
     VALUES ($id, $channel_id, $message_id, $caption, $duration_seconds, $thumbnail_url, $posted_at, $file_ref, $width, $height, $supports_streaming, $file_name, $topic_id, $title_id, $season_number, $episode_number, $episode_end, $link_status, $link_source, $link_confidence)
     ON CONFLICT (channel_id, message_id) DO UPDATE SET
       caption = excluded.caption, duration_seconds = excluded.duration_seconds,
       thumbnail_url = excluded.thumbnail_url, posted_at = excluded.posted_at, file_ref = excluded.file_ref,
       width = excluded.width, height = excluded.height, supports_streaming = excluded.supports_streaming,
       file_name = excluded.file_name, topic_id = excluded.topic_id, title_id = excluded.title_id,
       season_number = excluded.season_number, episode_number = excluded.episode_number,
       episode_end = excluded.episode_end, link_status = excluded.link_status,
       link_source = excluded.link_source, link_confidence = excluded.link_confidence`,
  );

  // O restore preserva os IDs do backup, mas o banco atual pode ter o mesmo título
  // (`source` + `source_id`) com outro UUID — típico depois de reinstalar e abrir o título
  // antes de importar. Sem remover a linha conflitante, o INSERT bate no UNIQUE(source, source_id)
  // e o backup inteiro é revertido. O backup é a fonte da verdade: a versão atual (e o que
  // cascadeia dela) dá lugar à versão restaurada.
  const insertProfile = db.query(
    `INSERT INTO profiles (id, name, created_at, kids) VALUES ($id, $name, $created_at, $kids)
     ON CONFLICT (id) DO UPDATE SET name = excluded.name, kids = excluded.kids`,
  );
  const deleteConflictingTitle = db.query('DELETE FROM titles WHERE source = $source AND source_id = $source_id AND id <> $id');

  const tx = db.transaction((data: BackupData) => {
    for (const t of data.titles) {
      deleteConflictingTitle.run({ $id: t.id, $source: t.source, $source_id: t.source_id });
      insertTitle.run({
        $id: t.id,
        $source: t.source,
        $source_id: t.source_id,
        $media_type: t.media_type,
        $title: t.title,
        $original_title: t.original_title,
        $overview: t.overview,
        $poster_path: t.poster_path,
        $backdrop_path: t.backdrop_path,
        $release_date: t.release_date,
        $vote_average: t.vote_average,
        $created_at: t.created_at,
        // Backups anteriores às colunas de estatísticas/refresh não as trazem: entram nulas.
        $metadata_status: t.metadata_status ?? null,
        $metadata_refreshed_at: t.metadata_refreshed_at ?? null,
        $genres: t.genres ?? null,
        $runtime_minutes: t.runtime_minutes ?? null,
      });
    }
    for (const s of data.seasons) {
      insertSeason.run({
        $id: s.id,
        $title_id: s.title_id,
        $season_number: s.season_number,
        $name: s.name,
        $overview: s.overview,
        $air_date: s.air_date,
        $poster_path: s.poster_path,
      });
    }
    for (const e of data.episodes) {
      insertEpisode.run({
        $id: e.id,
        $season_id: e.season_id,
        $episode_number: e.episode_number,
        $name: e.name,
        $overview: e.overview,
        $air_date: e.air_date,
        $runtime: e.runtime,
        $still_path: e.still_path,
      });
    }
    // Perfis do backup primeiro (as linhas apontam para eles); quem não existe no backup vai para o principal.
    // A casa que recebe pode já ter perfis: a soma não passa do teto, senão nada é importado.
    const union = new Set([...listProfileRows(db).map((p) => p.id), ...(data.profiles ?? []).map((p) => p.id)]);
    if (union.size > MAX_PROFILES) {
      throw new InvalidBackupError(`com este backup a casa ficaria com ${union.size} perfis; o limite é ${MAX_PROFILES}. Apague perfis antes de importar`);
    }
    for (const p of data.profiles ?? []) insertProfile.run({ $id: p.id, $name: p.name, $created_at: p.created_at, $kids: p.kids === 1 && p.id !== DEFAULT_PROFILE ? 1 : 0 });
    const known = new Set(listProfileRows(db).map((p) => p.id));
    const owner = (id: unknown): string => (typeof id === 'string' && known.has(id) ? id : DEFAULT_PROFILE);
    // Entrada de perfil que o backup não lista vai para o principal; se o principal já tem o título neste backup,
    // a primeira fica e a outra sai (duas entradas do mesmo título no mesmo perfil não cabem).
    const placed = new Set<string>();
    for (const l of data.libraryEntries) {
      const profileId = owner((l as { profile_id?: unknown }).profile_id);
      const slot = `${profileId}|${l.title_id}`;
      if (placed.has(slot)) continue;
      placed.add(slot);
      insertLibraryEntry.run({
        $id: l.id,
        $profile_id: profileId,
        $title_id: l.title_id,
        $watch_status: l.watch_status,
        $rating: l.rating,
        $notes: l.notes,
        $current_season: l.current_season,
        $current_episode: l.current_episode,
        // Backups antigos não têm o contador: entram com 0, como uma entrada nova.
        $rewatch_count: l.rewatch_count ?? 0,
        // Normaliza ao restaurar: um backup editado à mão não grava tag fora da regra.
        $tags: typeof l.tags === 'string' && parseStoredTags(l.tags).length ? JSON.stringify(parseStoredTags(l.tags)) : null,
        $added_at: l.added_at,
        $updated_at: l.updated_at,
      });
    }
    if (data.libraryHistory) {
      for (const h of data.libraryHistory) {
        insertLibraryHistory.run({
          $id: h.id,
          $profile_id: owner((h as { profile_id?: unknown }).profile_id),
          $title_id: h.title_id,
          $kind: h.kind,
          $at: h.at,
          $detail: h.detail,
        });
      }
    }
    if (data.telegramChannels) {
      for (const c of data.telegramChannels) {
        insertTelegramChannel.run({
          $id: c.id,
          $mode: c.mode,
          $handle: c.handle,
          $cursor: c.cursor,
          $created_at: c.created_at,
        });
      }
    }
    if (data.telegramItems) {
      for (const i of data.telegramItems) {
        insertTelegramItem.run({
          $id: i.id,
          $channel_id: i.channel_id,
          $message_id: i.message_id,
          $caption: i.caption,
          $duration_seconds: i.duration_seconds,
          $thumbnail_url: i.thumbnail_url,
          $posted_at: i.posted_at,
          $file_ref: i.file_ref,
          // Backups anteriores às colunas de mídia/vínculo/tópico não as trazem: ficam nulas.
          $width: i.width ?? null,
          $height: i.height ?? null,
          $supports_streaming: i.supports_streaming ?? null,
          $file_name: i.file_name ?? null,
          $topic_id: i.topic_id ?? null,
          $title_id: i.title_id ?? null,
          $season_number: i.season_number ?? null,
          $episode_number: i.episode_number ?? null,
          $episode_end: i.episode_end ?? null,
          $link_status: i.link_status ?? null,
          $link_source: i.link_source ?? null,
          $link_confidence: i.link_confidence ?? null,
        });
      }
    }
    // Depois dos títulos (FK de list_items). Backup sem os campos novos simplesmente não traz linhas.
    importListsBackup(db, data);
    // LWW: reimportar um backup antigo não regride uma posição mais nova que já está no banco.
    if (data.playbackPositions) {
      for (const p of data.playbackPositions) withProfile(owner(p.profile_id), () => upsertPlaybackEntry(db, parsePlaybackEntry(p.key, p)));
    }
  });
  tx(backup);

  return {
    titles: backup.titles.length,
    seasons: backup.seasons.length,
    episodes: backup.episodes.length,
    libraryEntries: backup.libraryEntries.length,
    libraryHistory: backup.libraryHistory?.length ?? 0,
    lists: backup.lists?.length ?? 0,
    savedViews: backup.savedViews?.length ?? 0,
  };
};
