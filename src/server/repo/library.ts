import type { Database } from 'bun:sqlite';
import { currentProfile } from '../profiles/context.ts';
import type { LibraryEntryRow, TitleRow, WatchStatus } from '../types.ts';
import { SQL_BATCH } from './titles.ts';
import { recordAdded, recordProgress, recordRewatchStarted, recordStatusChange, updateLatestFinishedRating } from './library-history.ts';

export type LibraryItem = LibraryEntryRow & { title: TitleRow };

const JOIN_SELECT = `
  SELECT
    le.id, le.title_id, le.watch_status, le.rating, le.notes,
    le.current_season, le.current_episode, le.rewatch_count, le.tags, le.added_at, le.updated_at,
    t.id as t_id, t.source as t_source, t.source_id as t_source_id, t.media_type as t_media_type,
    t.title as t_title, t.original_title as t_original_title, t.overview as t_overview,
    t.poster_path as t_poster_path, t.backdrop_path as t_backdrop_path,
    t.release_date as t_release_date, t.vote_average as t_vote_average, t.created_at as t_created_at,
    t.metadata_status as t_metadata_status, t.metadata_refreshed_at as t_metadata_refreshed_at,
    t.genres as t_genres, t.runtime_minutes as t_runtime_minutes
  FROM library_entries le JOIN titles t ON t.id = le.title_id
`;

interface JoinedRow {
  id: string;
  title_id: string;
  watch_status: WatchStatus;
  rating: number | null;
  notes: string | null;
  current_season: number | null;
  current_episode: number | null;
  rewatch_count: number;
  tags: string | null;
  added_at: string;
  updated_at: string;
  t_id: string;
  t_source: TitleRow['source'];
  t_source_id: string;
  t_media_type: TitleRow['media_type'];
  t_title: string;
  t_original_title: string | null;
  t_overview: string | null;
  t_poster_path: string | null;
  t_backdrop_path: string | null;
  t_release_date: string | null;
  t_vote_average: number | null;
  t_created_at: string;
  t_metadata_status: string | null;
  t_metadata_refreshed_at: string | null;
  t_genres: string | null;
  t_runtime_minutes: number | null;
}

const toLibraryItem = (row: JoinedRow): LibraryItem => ({
  id: row.id,
  title_id: row.title_id,
  watch_status: row.watch_status,
  rating: row.rating,
  notes: row.notes,
  current_season: row.current_season,
  current_episode: row.current_episode,
  rewatch_count: row.rewatch_count,
  tags: row.tags,
  added_at: row.added_at,
  updated_at: row.updated_at,
  title: {
    id: row.t_id,
    source: row.t_source,
    source_id: row.t_source_id,
    media_type: row.t_media_type,
    title: row.t_title,
    original_title: row.t_original_title,
    overview: row.t_overview,
    poster_path: row.t_poster_path,
    backdrop_path: row.t_backdrop_path,
    release_date: row.t_release_date,
    vote_average: row.t_vote_average,
    created_at: row.t_created_at,
    metadata_status: row.t_metadata_status,
    metadata_refreshed_at: row.t_metadata_refreshed_at,
    genres: row.t_genres,
    runtime_minutes: row.t_runtime_minutes,
  },
});

export const getLibraryEntryByTitle = (db: Database, titleId: string): LibraryEntryRow | null =>
  db.query<LibraryEntryRow, [string, string]>('SELECT * FROM library_entries WHERE profile_id = ? AND title_id = ?').get(currentProfile(), titleId);

/** Entradas dos títulos dados, em lotes (uma consulta por lote). */
export const getLibraryEntriesByTitles = (db: Database, titleIds: string[]): LibraryEntryRow[] => {
  const rows: LibraryEntryRow[] = [];
  for (let i = 0; i < titleIds.length; i += SQL_BATCH) {
    const chunk = titleIds.slice(i, i + SQL_BATCH);
    rows.push(
      ...db
        .query<LibraryEntryRow, string[]>(`SELECT * FROM library_entries WHERE profile_id = ? AND title_id IN (${chunk.map(() => '?').join(',')})`)
        .all(currentProfile(), ...chunk),
    );
  }
  return rows;
};

/**
 * Séries/filmes TMDB que você acompanha (quero ver / assistindo), mais os que ainda não têm gêneros (backfill): o alvo do refresh automático. O limite protege
 * a consulta; a ordem põe o refresh mais antigo (ou nunca feito) primeiro, então o teto não esconde títulos vencidos.
 */
export const listFollowedTmdbTitles = (db: Database, limit: number): TitleRow[] =>
  db
    .query<TitleRow, [number]>(
      // Trabalho de fundo: vale para a lista de qualquer pessoa da casa (DISTINCT, o título é um só).
      `SELECT DISTINCT t.* FROM library_entries le JOIN titles t ON t.id = le.title_id
       WHERE t.source = 'tmdb' AND (le.watch_status IN ('want', 'watching') OR t.genres IS NULL)
       ORDER BY t.metadata_refreshed_at IS NOT NULL, t.metadata_refreshed_at ASC
       LIMIT ?`,
    )
    .all(limit);

/** Títulos marcados como assistidos (origem e id, para a exportação decidir o que falta no Trakt). */
export const listWatchedTitles = (db: Database): Array<Pick<TitleRow, 'source' | 'source_id' | 'media_type'>> =>
  db
    .query<Pick<TitleRow, 'source' | 'source_id' | 'media_type'>, [string]>(
      `SELECT t.source, t.source_id, t.media_type FROM library_entries le JOIN titles t ON t.id = le.title_id WHERE le.profile_id = ? AND le.watch_status = 'watched'`,
    )
    .all(currentProfile());

/** Títulos que já estão na lista da pessoa, como `fonte:tipo:id`: vitrines marcam o que ela já tem sem uma consulta por item. */
export const libraryCatalogKeys = (db: Database): Set<string> =>
  new Set(
    db
      .query<{ k: string }, [string]>(
        `SELECT t.source || ':' || t.media_type || ':' || t.source_id AS k FROM library_entries le JOIN titles t ON t.id = le.title_id WHERE le.profile_id = ?`,
      )
      .all(currentProfile())
      .map((r) => r.k),
  );

export interface LibraryPatch {
  watchStatus?: WatchStatus;
  rating?: number | null;
  notes?: string | null;
  currentSeason?: number | null;
  currentEpisode?: number | null;
  /** Já normalizadas (`normalizeTags`); lista vazia limpa. */
  tags?: string[];
}

const tagsColumn = (tags: string[]): string | null => (tags.length ? JSON.stringify(tags) : null);

const selectItem = (db: Database, titleId: string): LibraryItem => {
  const row = db.query<JoinedRow, [string, string]>(`${JOIN_SELECT} WHERE le.profile_id = ? AND le.title_id = ?`).get(currentProfile(), titleId);
  if (!row) throw new Error('falha ao gravar item na lista');
  return toLibraryItem(row);
};

/** Grava a entrada e o histórico na mesma transação: sem evento órfão nem mudança sem evento. */
export interface UpsertOptions {
  /**
   * A pessoa marcou agora, na tela: entrar direto como "assistido" (ou "assistindo") é uma sessão, e conta no diário e
   * nas estatísticas. Importação não liga isto: quando a pessoa terminou não é conhecido, e não foi hoje.
   */
  recordSession?: boolean;
}

export const upsertLibraryEntry = (db: Database, titleId: string, patch: LibraryPatch, { recordSession = false }: UpsertOptions = {}): LibraryItem => {
  const now = new Date().toISOString();
  db.transaction(() => {
    const existing = getLibraryEntryByTitle(db, titleId);
    if (!existing) {
      db.query(
        `INSERT INTO library_entries (id, profile_id, title_id, watch_status, rating, notes, current_season, current_episode, tags, added_at, updated_at)
         VALUES ($id, $profile, $titleId, $watchStatus, $rating, $notes, $currentSeason, $currentEpisode, $tags, $addedAt, $updatedAt)`,
      ).run({
        $id: crypto.randomUUID(),
        $profile: currentProfile(),
        $titleId: titleId,
        $watchStatus: patch.watchStatus ?? 'want',
        $rating: patch.rating ?? null,
        $notes: patch.notes ?? null,
        $currentSeason: patch.currentSeason ?? null,
        $currentEpisode: patch.currentEpisode ?? null,
        $tags: tagsColumn(patch.tags ?? []),
        $addedAt: now,
        $updatedAt: now,
      });
      recordAdded(db, titleId, now);
      if (recordSession) recordStatusChange(db, titleId, 'want', patch.watchStatus ?? 'want', now, patch.rating ?? null);
      return;
    }
    const watchStatus = patch.watchStatus ?? existing.watch_status;
    const currentSeason = patch.currentSeason !== undefined ? patch.currentSeason : existing.current_season;
    const currentEpisode = patch.currentEpisode !== undefined ? patch.currentEpisode : existing.current_episode;
    db.query(
      `UPDATE library_entries SET
         watch_status = $watchStatus, rating = $rating, notes = $notes,
         current_season = $currentSeason, current_episode = $currentEpisode, tags = $tags, updated_at = $updatedAt
       WHERE id = $id`,
    ).run({
      $id: existing.id,
      $watchStatus: watchStatus,
      $rating: patch.rating !== undefined ? patch.rating : existing.rating,
      $notes: patch.notes !== undefined ? patch.notes : existing.notes,
      $currentSeason: currentSeason,
      $currentEpisode: currentEpisode,
      $tags: patch.tags !== undefined ? tagsColumn(patch.tags) : existing.tags,
      $updatedAt: now,
    });
    const rating = patch.rating !== undefined ? patch.rating : existing.rating;
    recordStatusChange(db, titleId, existing.watch_status, watchStatus, now, rating);
    if (watchStatus === 'watched' && existing.watch_status === 'watched' && rating !== existing.rating) updateLatestFinishedRating(db, titleId, rating);
    if (currentSeason !== existing.current_season || currentEpisode !== existing.current_episode) {
      recordProgress(db, titleId, currentSeason, currentEpisode, now);
    }
  })();
  return selectItem(db, titleId);
};

export const getLibraryItemByTitle = (db: Database, titleId: string): LibraryItem | null => {
  const row = db.query<JoinedRow, [string, string]>(`${JOIN_SELECT} WHERE le.profile_id = ? AND le.title_id = ?`).get(currentProfile(), titleId);
  return row ? toLibraryItem(row) : null;
};

export type RewatchOutcome = { ok: true; item: LibraryItem } | { ok: false; reason: 'not_found' | 'not_finished' };

/** Revisão: só a partir de assistido. Volta para "assistindo", conta a revisão e registra o início. */
export const rewatchLibraryEntry = (db: Database, titleId: string): RewatchOutcome =>
  db.transaction((): RewatchOutcome => {
    const existing = getLibraryEntryByTitle(db, titleId);
    if (!existing) return { ok: false, reason: 'not_found' };
    if (existing.watch_status !== 'watched') return { ok: false, reason: 'not_finished' };
    const now = new Date().toISOString();
    db.query(`UPDATE library_entries SET watch_status = 'watching', rewatch_count = rewatch_count + 1, updated_at = ? WHERE id = ?`).run(now, existing.id);
    recordRewatchStarted(db, titleId, now);
    return { ok: true, item: selectItem(db, titleId) };
  })();

export const removeLibraryEntry = (db: Database, id: string): void => {
  db.query('DELETE FROM library_entries WHERE id = ? AND profile_id = ?').run(id, currentProfile());
};

// `le.id` desempata quem tem o mesmo `updated_at` (ações em massa e importação gravam o mesmo instante): sem ele, páginas vizinhas podiam repetir ou pular itens.
const LIBRARY_ORDER = 'ORDER BY le.updated_at DESC, le.id';

const statusFilter = (status?: WatchStatus): { where: string; params: string[] } =>
  status ? { where: 'WHERE le.profile_id = ? AND le.watch_status = ?', params: [currentProfile(), status] } : { where: 'WHERE le.profile_id = ?', params: [currentProfile()] };

/** A biblioteca inteira do perfil: para quem precisa de tudo (exportar CSV, visões salvas, recomendações, importação). */
export const listLibrary = (db: Database, status?: WatchStatus): LibraryItem[] => {
  const { where, params } = statusFilter(status);
  return db.query<JoinedRow, string[]>(`${JOIN_SELECT} ${where} ${LIBRARY_ORDER}`).all(...params).map(toLibraryItem);
};

export const countLibrary = (db: Database, status?: WatchStatus): number => {
  const { where, params } = statusFilter(status);
  return db.query<{ n: number }, string[]>(`SELECT COUNT(*) AS n FROM library_entries le ${where}`).get(...params)?.n ?? 0;
};

/** Uma página da biblioteca, na mesma ordem de `listLibrary`; `total` conta tudo que o filtro de status pega. */
export const listLibraryPage = (db: Database, page: { status?: WatchStatus; limit: number; offset: number }): { items: LibraryItem[]; total: number } => {
  const { where, params } = statusFilter(page.status);
  const rows = db.query<JoinedRow, (string | number)[]>(`${JOIN_SELECT} ${where} ${LIBRARY_ORDER} LIMIT ? OFFSET ?`).all(...params, page.limit, page.offset);
  return { items: rows.map(toLibraryItem), total: countLibrary(db, page.status) };
};

export type BulkLibraryAction = { type: 'status'; watchStatus: WatchStatus } | { type: 'remove' };

/** Aplica a mesma ação a várias entradas (por título) numa transação só; devolve quantas existiam e foram afetadas. */
export const bulkLibraryAction = (db: Database, titleIds: string[], action: BulkLibraryAction): number => {
  const unique = [...new Set(titleIds)];
  if (unique.length === 0) return 0;
  const run = db.transaction((): number => {
    let total = 0;
    const now = new Date().toISOString();
    const profile = currentProfile();
    for (let i = 0; i < unique.length; i += SQL_BATCH) {
      const chunk = unique.slice(i, i + SQL_BATCH);
      const marks = chunk.map(() => '?').join(',');
      if (action.type === 'remove') {
        total += db.query(`DELETE FROM library_entries WHERE profile_id = ? AND title_id IN (${marks})`).run(profile, ...chunk).changes;
        continue;
      }
      const before = db
        .query<{ title_id: string; watch_status: WatchStatus; rating: number | null }, string[]>(
          `SELECT title_id, watch_status, rating FROM library_entries WHERE profile_id = ? AND title_id IN (${marks})`,
        )
        .all(profile, ...chunk);
      const result = db
        .query(`UPDATE library_entries SET watch_status = ?, updated_at = ? WHERE profile_id = ? AND title_id IN (${marks})`)
        .run(action.watchStatus, now, profile, ...chunk);
      for (const row of before) recordStatusChange(db, row.title_id, row.watch_status, action.watchStatus, now, row.rating);
      total += result.changes;
    }
    return total;
  });
  return run();
};
