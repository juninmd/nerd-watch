import type { Database } from 'bun:sqlite';
import { tvmazeShowDetails } from '../providers/tvmaze.ts';
import { setCatalogStats } from '../repo/titles.ts';
import type { TitleRow } from '../types.ts';

type FetchStats = (id: number) => Promise<{ genres: string[]; runtimeMinutes: number | null }>;

/** Grava gêneros e duração de um show TVmaze; sem isso as Estatísticas ficam em 0 h sem chave TMDB. Nunca lança. */
export const enrichTvmazeStats = async (db: Database, title: Pick<TitleRow, 'id' | 'source' | 'source_id'>, fetchStats: FetchStats = tvmazeShowDetails): Promise<boolean> => {
  const id = Number(title.source_id);
  if (title.source !== 'tvmaze' || !Number.isInteger(id) || id <= 0) return false;
  try {
    const { genres, runtimeMinutes } = await fetchStats(id);
    setCatalogStats(db, title.id, { genres, runtimeMinutes });
    return true;
  } catch {
    return false;
  }
};

/** Títulos TVmaze já na biblioteca que ainda não têm gêneros (adicionados antes desta rotina). */
export const listTvmazeWithoutStats = (db: Database, limit: number): TitleRow[] =>
  db
    .query<TitleRow, [number]>(
      `SELECT t.* FROM titles t WHERE t.source = 'tvmaze' AND t.genres IS NULL AND EXISTS (SELECT 1 FROM library_entries le WHERE le.title_id = t.id) LIMIT ?`,
    )
    .all(limit);

/** Uma passada em série (poucas chamadas, sem rajada na TVmaze); devolve quantos títulos foram preenchidos. */
export const backfillTvmazeStats = async (db: Database, limit = 100, fetchStats?: FetchStats): Promise<number> => {
  let done = 0;
  for (const title of listTvmazeWithoutStats(db, limit)) if (await enrichTvmazeStats(db, title, fetchStats)) done += 1;
  return done;
};
