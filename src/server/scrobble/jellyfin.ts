/**
 * Evento do plugin Webhook do Jellyfin (template JSON do README de `docs/scrobble.md`). Só "assistiu até o fim"
 * conta: `PlaybackStop` com `PlayedToCompletion`. O template renderiza tudo como texto, então números e booleanos
 * chegam como string e são aceitos nos dois formatos.
 */
export type ScrobbleEvent =
  | { kind: 'movie'; tmdbId: string | null; name: string; year: number | null }
  | { kind: 'episode'; seriesName: string; season: number; episode: number };

const NAME_MAX = 300;

const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const intIn = (v: unknown, min: number, max: number): number | null => {
  const s = text(v);
  if (!/^\d{1,4}$/.test(s)) return null;
  const n = Number(s);
  return n >= min && n <= max ? n : null;
};
const isTrue = (v: unknown): boolean => v === true || text(v).toLowerCase() === 'true';

export const parseJellyfinEvent = (body: Record<string, unknown>): ScrobbleEvent | null => {
  if (text(body.NotificationType) !== 'PlaybackStop' || !isTrue(body.PlayedToCompletion)) return null;
  const type = text(body.ItemType);
  if (type === 'Movie') {
    const name = text(body.Name).slice(0, NAME_MAX);
    const tmdb = text(body.Provider_tmdb);
    const tmdbId = /^\d{1,10}$/.test(tmdb) ? tmdb : null;
    if (!tmdbId && !name) return null;
    return { kind: 'movie', tmdbId, name, year: intIn(body.Year, 1870, 9999) };
  }
  if (type === 'Episode') {
    const seriesName = text(body.SeriesName).slice(0, NAME_MAX);
    const season = intIn(body.SeasonNumber, 0, 999);
    const episode = intIn(body.EpisodeNumber, 1, 9999);
    if (!seriesName || season === null || episode === null) return null;
    return { kind: 'episode', seriesName, season, episode };
  }
  return null;
};
