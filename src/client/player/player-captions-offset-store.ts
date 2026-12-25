import type { CaptionContext } from './player-captions-model.ts';
import type { KeyValueStore } from './player-captions-prefs.ts';
import { OFFSET_LIMIT_MS } from './player-captions-offset.ts';

/** Sincronia da legenda lembrada por título/episódio: o ajuste de quem já acertou o atraso uma vez vale na próxima abertura. */

export const CAPTION_OFFSETS_KEY = 'nw.captions.offsets';
/** Teto de títulos guardados: o mais antigo sai primeiro, para o armazenamento não crescer sem fim. */
export const MAX_STORED_OFFSETS = 200;

/** Chave do item: id da TMDB (com temporada e episódio), item do Archive ou o título buscado. Null sem identidade estável. */
export const offsetKey = (ctx: CaptionContext | null): string | null => {
  if (!ctx) return null;
  if (ctx.tmdbId) return `tmdb:${ctx.mediaType ?? 'movie'}:${ctx.tmdbId}:${ctx.season ?? 0}:${ctx.episode ?? 0}`;
  if (ctx.archiveId) return `archive:${ctx.archiveId}`;
  const query = ctx.query?.trim().toLowerCase();
  return query ? `q:${query.slice(0, 120)}:${ctx.season ?? 0}:${ctx.episode ?? 0}` : null;
};

const readTable = (raw: string | null): Record<string, number> => {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, number> = {};
    for (const [key, value] of Object.entries(parsed)) {
      if (typeof value === 'number' && Number.isFinite(value) && value !== 0 && Math.abs(value) <= OFFSET_LIMIT_MS) {
        out[key] = Math.round(value);
      }
    }
    return out;
  } catch {
    return {};
  }
};

export interface CaptionOffsetStore {
  get(key: string | null): number;
  /** Zero apaga a entrada: "sem ajuste" não ocupa espaço. */
  set(key: string | null, offsetMs: number): void;
}

export const createOffsetStore = (store: KeyValueStore): CaptionOffsetStore => ({
  get: (key) => (key ? (readTable(store.getItem(CAPTION_OFFSETS_KEY))[key] ?? 0) : 0),
  set: (key, offsetMs) => {
    if (!key) return;
    const table = readTable(store.getItem(CAPTION_OFFSETS_KEY));
    delete table[key];
    if (offsetMs !== 0) table[key] = offsetMs;
    const keys = Object.keys(table);
    for (const old of keys.slice(0, Math.max(0, keys.length - MAX_STORED_OFFSETS))) delete table[old];
    store.setItem(CAPTION_OFFSETS_KEY, JSON.stringify(table));
  },
});
