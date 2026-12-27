import { SourceError } from '../sources/types.ts';
import type { IptvEntry } from './m3u.ts';

/** Servidor IPTV no padrão Xtream Codes: endereço, usuário e senha. */
export interface XtreamLogin {
  /** Origem do painel (`http://host:porta`), sem caminho. */
  base: string;
  username: string;
  password: string;
}

export type XtreamKind = 'live' | 'vod';

export interface XtreamCategory {
  id: string;
  name: string;
  count: number;
}

export interface XtreamStatus {
  active: boolean;
  /** ISO da expiração; nulo quando o painel não diz ou é vitalício. */
  expiresAt: string | null;
  maxConnections: number | null;
  activeConnections: number | null;
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const num = (v: unknown): number | null => {
  const n = typeof v === 'number' ? v : Number(str(v));
  return Number.isFinite(n) && str(v) !== '' ? n : null;
};

/**
 * Aceita como o usuário cola: `host:8080`, `http://host:8080/c/`, o endereço com `usuário:senha@` antes do host, ou o link `get.php?username=…&password=…`
 * (o que o provedor entrega). Usuário e senha dos campos separados valem quando o endereço não os traz.
 */
export const parseXtreamLogin = (server: string, username: string, password: string): XtreamLogin | null => {
  const raw = server.trim();
  // Outro esquema (`ftp://`, `file://`) não pode virar "host" com `http://` na frente.
  if (!raw || (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw) && !/^https?:\/\//i.test(raw))) return null;
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(raw) ? raw : `http://${raw}`);
  } catch {
    return null;
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
  const user = username.trim() || url.searchParams.get('username') || decodeURIComponent(url.username);
  const pass = password.trim() || url.searchParams.get('password') || decodeURIComponent(url.password);
  if (!user || !pass || !url.hostname) return null;
  return { base: url.origin, username: user, password: pass };
};

/** Link de lista no formato do painel (`get.php`/`player_api.php` com usuário e senha): é um servidor Xtream, não uma lista M3U avulsa. */
export const xtreamFromListUrl = (raw: string): XtreamLogin | null => {
  try {
    const url = new URL(raw);
    if (!/\/(?:get|player_api|panel_api)\.php$/i.test(url.pathname)) return null;
    return parseXtreamLogin(url.href, '', '');
  } catch {
    return null;
  }
};

export const apiUrl = (login: XtreamLogin, action?: string, categoryId?: string): string => {
  const url = new URL('/player_api.php', login.base);
  url.searchParams.set('username', login.username);
  url.searchParams.set('password', login.password);
  if (action) url.searchParams.set('action', action);
  if (categoryId) url.searchParams.set('category_id', categoryId);
  return url.href;
};

/**
 * Endereço do stream. Ao vivo pede sempre `.m3u8`: o padrão do painel é MPEG-TS cru, que nenhum navegador toca.
 * Usuário e senha entram no caminho codificados, então caracteres especiais não quebram a URL.
 */
export const streamUrl = (login: XtreamLogin, kind: XtreamKind, id: string, extension: string): string => {
  const ext = /^[a-z0-9]{2,5}$/i.test(extension) ? extension.toLowerCase() : 'mp4';
  const path = kind === 'live' ? 'live' : 'movie';
  return `${login.base}/${path}/${encodeURIComponent(login.username)}/${encodeURIComponent(login.password)}/${id}.${kind === 'live' ? 'm3u8' : ext}`;
};

export const parseStatus = (body: unknown): XtreamStatus => {
  const info = isRecord(body) && isRecord(body.user_info) ? body.user_info : null;
  // `auth: 0` ou a ausência do bloco é senha errada; painéis antigos não mandam `auth`, só `status`.
  if (!info || info.auth === 0 || info.auth === '0') throw new SourceError('usuário ou senha não aceitos pelo servidor', 400);
  const status = str(info.status).toLowerCase();
  if (status && status !== 'active') throw new SourceError(status === 'expired' ? 'a assinatura desse servidor expirou' : `conta ${status} no servidor`, 400);
  const exp = num(info.exp_date);
  return {
    active: true,
    expiresAt: exp && exp > 0 ? new Date(exp * 1000).toISOString() : null,
    maxConnections: num(info.max_connections),
    activeConnections: num(info.active_cons),
  };
};

const rows = (body: unknown): Record<string, unknown>[] => (Array.isArray(body) ? body.filter(isRecord) : []);

const VOD_PLAYABLE = new Set(['mp4', 'm4v', 'webm', 'mov']);

/** Filmes em MKV/AVI o navegador não toca: ficam de fora e `skipped` conta quantos, para a tela avisar. */
export const toEntries = (kind: XtreamKind, login: XtreamLogin, streams: unknown, names: Map<string, string>, wanted: ReadonlySet<string> | null): { entries: IptvEntry[]; skipped: number } => {
  const entries: IptvEntry[] = [];
  let skipped = 0;
  for (const row of rows(streams)) {
    const id = str(row.stream_id);
    const name = str(row.name);
    const category = str(row.category_id);
    if (!/^\d{1,12}$/.test(id) || !name || (wanted && !wanted.has(category))) continue;
    const ext = str(row.container_extension).toLowerCase();
    if (kind === 'vod' && !VOD_PLAYABLE.has(ext)) {
      skipped++;
      continue;
    }
    const logo = str(row.stream_icon);
    entries.push({
      name: name.slice(0, 200),
      url: streamUrl(login, kind, id, ext),
      logo: /^https?:\/\//i.test(logo) ? logo : null,
      group: names.get(category) ?? null,
      tvgId: str(row.epg_channel_id) || null,
      referrer: null,
      userAgent: null,
    });
  }
  return { entries, skipped };
};

/** Quantos itens tocáveis há por categoria (filme em MKV/AVI não conta). */
export const countByCategory = (kind: XtreamKind, streams: unknown): Map<string, number> => {
  const counts = new Map<string, number>();
  for (const row of rows(streams)) {
    if (!/^\d{1,12}$/.test(str(row.stream_id)) || !str(row.name)) continue;
    if (kind === 'vod' && !VOD_PLAYABLE.has(str(row.container_extension).toLowerCase())) continue;
    counts.set(str(row.category_id), (counts.get(str(row.category_id)) ?? 0) + 1);
  }
  return counts;
};

export const categoryNames = (body: unknown): Map<string, string> => {
  const out = new Map<string, string>();
  for (const row of rows(body)) {
    const id = str(row.category_id);
    const name = str(row.category_name);
    if (/^\d{1,12}$/.test(id) && name) out.set(id, name.slice(0, 120));
  }
  return out;
};

/** Categorias com algo tocável, na ordem do painel. */
export const parseCategories = (body: unknown, counts: Map<string, number>): XtreamCategory[] =>
  [...categoryNames(body)].flatMap(([id, name]) => ((counts.get(id) ?? 0) > 0 ? [{ id, name, count: counts.get(id) ?? 0 }] : []));
