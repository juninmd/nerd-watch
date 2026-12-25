import type { Database } from 'bun:sqlite';
import { getLibraryEntryByTitle, upsertLibraryEntry } from '../repo/library.ts';
import { findTmdbTitles } from '../repo/titles.ts';
import { currentProfile } from '../profiles/context.ts';
import type { ScrobbleEvent } from './jellyfin.ts';

export type ScrobbleOutcome =
  | { status: 'marked'; titleId: string }
  | { status: 'ignored'; reason: 'not_found' | 'ambiguous' | 'not_newer' };

/** Comparação de nome sem caixa, acento nem pontuação: "Dark (2017)" do servidor não vira outro título. */
export const nameKey = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase('pt-BR')
    .replace(/\(\d{4}\)/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

interface Candidate {
  id: string;
  title: string;
  original_title: string | null;
  release_date: string | null;
}

/** Só títulos que já estão na biblioteca: o servidor de mídia não cria título novo por nome. */
const libraryByName = (db: Database, mediaType: 'movie' | 'tv', name: string, year: number | null): Candidate[] => {
  const key = nameKey(name);
  if (!key) return [];
  const rows = db
    .query<Candidate, [string, string]>(
      `SELECT t.id, t.title, t.original_title, t.release_date FROM library_entries le JOIN titles t ON t.id = le.title_id
       WHERE t.media_type = ? AND le.profile_id = ?`,
    )
    .all(mediaType, currentProfile());
  return rows.filter(
    (r) => (nameKey(r.title) === key || (r.original_title !== null && nameKey(r.original_title) === key)) && (year === null || !r.release_date || r.release_date.startsWith(String(year))),
  );
};

const one = (c: Candidate[]): ScrobbleOutcome | Candidate =>
  c.length === 0 ? { status: 'ignored', reason: 'not_found' } : c.length > 1 ? { status: 'ignored', reason: 'ambiguous' } : (c[0] as Candidate);

const applyMovie = (db: Database, e: Extract<ScrobbleEvent, { kind: 'movie' }>): ScrobbleOutcome => {
  const byId = e.tmdbId ? findTmdbTitles(db, [e.tmdbId]).filter((t) => t.media_type === 'movie' && getLibraryEntryByTitle(db, t.id)) : [];
  const found = byId[0] ? { id: byId[0].id } : one(libraryByName(db, 'movie', e.name, e.year));
  if ('status' in found) return found;
  if (getLibraryEntryByTitle(db, found.id)?.watch_status === 'watched') return { status: 'ignored', reason: 'not_newer' };
  upsertLibraryEntry(db, found.id, { watchStatus: 'watched' });
  return { status: 'marked', titleId: found.id };
};

/** Só avança: rever um episódio antigo no servidor não puxa o marcador para trás. */
const applyEpisode = (db: Database, e: Extract<ScrobbleEvent, { kind: 'episode' }>): ScrobbleOutcome => {
  const found = one(libraryByName(db, 'tv', e.seriesName, null));
  if ('status' in found) return found;
  const entry = getLibraryEntryByTitle(db, found.id);
  const cs = entry?.current_season ?? null;
  const ce = entry?.current_episode ?? null;
  if (cs !== null && ce !== null && (e.season < cs || (e.season === cs && e.episode <= ce))) return { status: 'ignored', reason: 'not_newer' };
  const watchStatus = entry?.watch_status === 'watched' ? 'watched' : 'watching';
  upsertLibraryEntry(db, found.id, { watchStatus, currentSeason: e.season, currentEpisode: e.episode });
  return { status: 'marked', titleId: found.id };
};

export const applyScrobble = (db: Database, e: ScrobbleEvent): ScrobbleOutcome => (e.kind === 'movie' ? applyMovie(db, e) : applyEpisode(db, e));
