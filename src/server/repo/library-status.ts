import type { Database } from 'bun:sqlite';
import { currentProfile } from '../profiles/context.ts';
import type { MediaType, TitleSource, WatchStatus } from '../types.ts';
import { SQL_BATCH } from './titles.ts';

export interface CatalogKey {
  source: TitleSource;
  sourceId: string;
  mediaType: MediaType;
}

/** Mesma chave nos dois lados: na TMDB o id de filme e o de série podem coincidir, então o tipo entra. */
export const catalogKey = (k: CatalogKey): string => `${k.source}:${k.mediaType}:${k.sourceId}`;

/**
 * Status na biblioteca do perfil atual para cada item de catálogo informado. Uma consulta por fonte (em lotes),
 * só com os ids pedidos: a busca não varre a biblioteca inteira a cada resposta.
 */
export const libraryStatusByKey = (db: Database, keys: readonly CatalogKey[]): Map<string, WatchStatus> => {
  const out = new Map<string, WatchStatus>();
  const bySource = new Map<TitleSource, Set<string>>();
  for (const k of keys) {
    const ids = bySource.get(k.source) ?? new Set<string>();
    ids.add(k.sourceId);
    bySource.set(k.source, ids);
  }
  for (const [source, idSet] of bySource) {
    const ids = [...idSet];
    for (let i = 0; i < ids.length; i += SQL_BATCH) {
      const chunk = ids.slice(i, i + SQL_BATCH);
      const rows = db
        .query<{ source: TitleSource; source_id: string; media_type: MediaType; watch_status: WatchStatus }, string[]>(
          `SELECT t.source, t.source_id, t.media_type, le.watch_status FROM library_entries le JOIN titles t ON t.id = le.title_id
           WHERE le.profile_id = ? AND t.source = ? AND t.source_id IN (${chunk.map(() => '?').join(',')})`,
        )
        .all(currentProfile(), source, ...chunk);
      for (const r of rows) out.set(catalogKey({ source: r.source, sourceId: r.source_id, mediaType: r.media_type }), r.watch_status);
    }
  }
  return out;
};
