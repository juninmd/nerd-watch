import type { CaptionContext } from './player-captions-model.ts';
import type { KeyValueStore } from './player-captions-prefs.ts';

/**
 * Legenda lembrada por título: quem vê anime com legenda em pt-BR e uma série nacional sem legenda não precisa
 * religar (ou desligar) a cada troca. A escolha de um título vale para todos os episódios dele e vence a
 * preferência geral; título sem escolha guardada segue a geral, como antes.
 */

export const CAPTION_BY_TITLE_KEY = 'nw.captions.byTitle';
/** Teto de títulos guardados: o mais antigo sai primeiro, para o armazenamento não crescer sem fim. */
export const MAX_STORED_TITLES = 200;

/** `off`: desligada neste título. Fora isso, o código do idioma escolhido (`pt-BR`, `en`). */
export type TitleCaptionChoice = 'off' | string;

const LANGUAGE_RE = /^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})?$/;
const isChoice = (v: unknown): v is TitleCaptionChoice => v === 'off' || (typeof v === 'string' && LANGUAGE_RE.test(v));

/** Chave do título inteiro (sem temporada nem episódio): o episódio seguinte herda a escolha do anterior. */
export const titleCaptionKey = (ctx: CaptionContext | null): string | null => {
  if (!ctx) return null;
  if (ctx.tmdbId) return `tmdb:${ctx.mediaType ?? 'movie'}:${ctx.tmdbId}`;
  if (ctx.imdbId) return `imdb:${ctx.imdbId}`;
  if (ctx.archiveId) return `archive:${ctx.archiveId}`;
  const query = ctx.query?.trim().toLowerCase();
  return query ? `q:${query.slice(0, 120)}` : null;
};

const readTable = (raw: string | null): Record<string, TitleCaptionChoice> => {
  if (!raw) return {};
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: Record<string, TitleCaptionChoice> = {};
    for (const [key, value] of Object.entries(parsed)) if (isChoice(value)) out[key] = value;
    return out;
  } catch {
    return {};
  }
};

export interface TitleCaptionStore {
  get(key: string | null): TitleCaptionChoice | null;
  set(key: string | null, choice: TitleCaptionChoice): void;
}

export const createTitleCaptionStore = (store: KeyValueStore): TitleCaptionStore => ({
  get: (key) => (key ? (readTable(store.getItem(CAPTION_BY_TITLE_KEY))[key] ?? null) : null),
  set: (key, choice) => {
    if (!key || !isChoice(choice)) return;
    const table = readTable(store.getItem(CAPTION_BY_TITLE_KEY));
    // Regravar move a chave para o fim: o teto descarta quem não é usado há mais tempo.
    delete table[key];
    table[key] = choice;
    const keys = Object.keys(table);
    for (const old of keys.slice(0, Math.max(0, keys.length - MAX_STORED_TITLES))) delete table[old];
    store.setItem(CAPTION_BY_TITLE_KEY, JSON.stringify(table));
  },
});

/** Idioma para ligar sozinha: a escolha do título vence; sem ela, a preferência geral (que pode ser "desligada"). */
export const autoLanguageFor = (choice: TitleCaptionChoice | null, general: () => string | null): string | null =>
  choice === 'off' ? null : (choice ?? general());
