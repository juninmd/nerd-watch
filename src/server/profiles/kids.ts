import type { Database } from 'bun:sqlite';
import { currentProfile, DEFAULT_PROFILE } from './context.ts';

/**
 * Perfil infantil: a busca do catálogo só mostra títulos marcados como família ou infantil. A TMDB marca o gênero
 * em `genre_ids` (10751 Família, 10762 Kids nas séries); a TVmaze, em `genres` ("Children", "Family").
 * Animação sozinha não basta (há muita animação adulta), e terror, crime, suspense e guerra tiram o título mesmo
 * quando ele também é de família. Fontes sem gênero confiável (AniList, Internet Archive, addons) ficam de fora.
 */
export const KIDS_TMDB_GENRES: ReadonlySet<number> = new Set([10751, 10762]);
export const ADULT_TMDB_GENRES: ReadonlySet<number> = new Set([27, 80, 53, 10752]);
export const KIDS_TVMAZE_GENRES: ReadonlySet<string> = new Set(['Children', 'Family']);
export const ADULT_TVMAZE_GENRES: ReadonlySet<string> = new Set(['Horror', 'Crime', 'Thriller', 'War']);

export const isKidsProfile = (db: Database, id: string = currentProfile()): boolean =>
  id !== DEFAULT_PROFILE && db.query<{ kids: number }, [string]>('SELECT kids FROM profiles WHERE id = ?').get(id)?.kids === 1;

const safe = <T>(tags: readonly T[] | undefined, kids: ReadonlySet<T>, adult: ReadonlySet<T>): boolean => {
  const list = tags ?? [];
  return list.some((t) => kids.has(t)) && !list.some((t) => adult.has(t));
};

export const kidsSafeTmdb = (genreIds: readonly number[] | undefined): boolean => safe(genreIds, KIDS_TMDB_GENRES, ADULT_TMDB_GENRES);

export const kidsSafeTvmaze = (genres: readonly string[] | undefined): boolean => safe(genres, KIDS_TVMAZE_GENRES, ADULT_TVMAZE_GENRES);
