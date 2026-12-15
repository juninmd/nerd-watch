import type { ScrobbleEvent } from './jellyfin.ts';

/**
 * Webhook do Plex (exige Plex Pass): POST multipart com o JSON no campo `payload` (e, às vezes, uma miniatura).
 * `media.scrobble` dispara quando o item passa de 90% assistido. Os nomes dos campos de `Metadata`
 * (`grandparentTitle`, `parentIndex`, `index`, `Guid`) seguem o formato público do Plex e não foram
 * conferidos contra um servidor real nesta versão.
 */
const NAME_MAX = 300;

const obj = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const text = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const intIn = (v: unknown, min: number, max: number): number | null => {
  const s = text(v);
  if (!/^\d{1,4}$/.test(s)) return null;
  const n = Number(s);
  return n >= min && n <= max ? n : null;
};

const tmdbOf = (meta: Record<string, unknown>): string | null => {
  const guids = Array.isArray(meta.Guid) ? meta.Guid : [];
  for (const g of guids) {
    const m = /^tmdb:\/\/(\d{1,10})$/.exec(text(obj(g).id));
    if (m) return m[1] as string;
  }
  return null;
};

export const parsePlexEvent = (payload: Record<string, unknown>): ScrobbleEvent | null => {
  if (text(payload.event) !== 'media.scrobble') return null;
  const meta = obj(payload.Metadata);
  const type = text(meta.type);
  if (type === 'movie') {
    const name = text(meta.title).slice(0, NAME_MAX);
    const tmdbId = tmdbOf(meta);
    if (!tmdbId && !name) return null;
    return { kind: 'movie', tmdbId, name, year: intIn(meta.year, 1870, 9999) };
  }
  if (type === 'episode') {
    const seriesName = text(meta.grandparentTitle).slice(0, NAME_MAX);
    const season = intIn(meta.parentIndex, 0, 999);
    const episode = intIn(meta.index, 1, 9999);
    if (!seriesName || season === null || episode === null) return null;
    return { kind: 'episode', seriesName, season, episode };
  }
  return null;
};

const PAYLOAD_MAX_BYTES = 2 * 1024 * 1024;

/** Lê o corpo com teto em streaming e devolve o objeto do campo `payload` (multipart) ou o próprio JSON. */
export const readPlexPayload = async (req: Request): Promise<Record<string, unknown> | null> => {
  const reader = req.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > PAYLOAD_MAX_BYTES) {
      await reader.cancel().catch(() => undefined);
      throw new Error('corpo grande demais');
    }
    chunks.push(value);
  }
  const bytes = Buffer.concat(chunks);
  const type = req.headers.get('content-type') ?? '';
  let raw: string;
  if (type.toLowerCase().startsWith('multipart/form-data')) {
    const field = (await new Response(bytes, { headers: { 'content-type': type } }).formData()).get('payload');
    if (typeof field !== 'string') return null;
    raw = field;
  } else {
    raw = new TextDecoder().decode(bytes);
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    return typeof parsed === 'object' && parsed !== null && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
};
