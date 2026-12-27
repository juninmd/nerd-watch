import { createHash } from 'node:crypto';
import type { NewTelegramItem } from '../../repo/telegram.ts';
import { registerDescriptor, registerSource } from '../sources/registry.ts';
import { type FileSource, SourceError } from '../sources/types.ts';
import { downloadThumb, fetchPlaylist } from './api.ts';
import { splitHints, withHints } from './hints.ts';
import type { IptvEntry } from './m3u.ts';
import { serveStream } from './proxy.ts';
import { listXtream, checkLogin } from './xtream-api.ts';
import { parseXtreamLogin, xtreamFromListUrl, type XtreamKind, type XtreamLogin } from './xtream.ts';

const PREFIX = 'iptv:';
const XTREAM_PREFIX = 'xtream:';
const NO_VIDEO_EXT = /\.(mp4|m4v|mkv|webm|mov|avi|ogv|ts|wmv|flv)$/i;

/** O link da lista é o próprio handle (a lista pode não ter nome nem id estável): `iptv:<base64url do link>`. */
export const handleOfUrl = (url: string): string => `${PREFIX}${Buffer.from(url).toString('base64url')}`;

export const urlOfHandle = (handle: string): string | null => {
  if (!handle.startsWith(PREFIX)) return null;
  const url = Buffer.from(handle.slice(PREFIX.length), 'base64url').toString('utf8');
  return /^https?:\/\//i.test(url) ? url : null;
};

/** Escolha feita ao conectar um servidor: login, o que importar (ao vivo ou filmes) e as categorias (`null` = todas). */
export interface XtreamSelection {
  login: XtreamLogin;
  kind: XtreamKind;
  categories: string[] | null;
}

export const handleOfXtream = (sel: XtreamSelection): string =>
  `${XTREAM_PREFIX}${Buffer.from(JSON.stringify({ b: sel.login.base, u: sel.login.username, p: sel.login.password, k: sel.kind, c: sel.categories })).toString('base64url')}`;

/** Revalidado a cada uso: um backup importado pode trazer lixo. */
export const xtreamOfHandle = (handle: string): XtreamSelection | null => {
  if (!handle.startsWith(XTREAM_PREFIX)) return null;
  try {
    const raw = JSON.parse(Buffer.from(handle.slice(XTREAM_PREFIX.length), 'base64url').toString('utf8')) as Record<string, unknown>;
    const login = parseXtreamLogin(String(raw.b ?? ''), String(raw.u ?? ''), String(raw.p ?? ''));
    const categories = Array.isArray(raw.c) && raw.c.every((id) => typeof id === 'string' && /^\d{1,12}$/.test(id)) ? (raw.c as string[]) : null;
    return login && (raw.k === 'live' || raw.k === 'vod') ? { login, kind: raw.k, categories } : null;
  } catch {
    return null;
  }
};

const KIND_LABEL: Record<XtreamKind, string> = { live: 'TV ao vivo', vod: 'Filmes' };

/** Entrada do formulário (JSON) ou link `get.php` do provedor; null quando é outra coisa (lista M3U comum). */
export const parseXtreamInput = (raw: string): XtreamSelection | null => {
  if (raw.startsWith('{')) {
    let body: Record<string, unknown>;
    try {
      body = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      throw new SourceError('dados do servidor inválidos', 400);
    }
    const login = parseXtreamLogin(String(body.server ?? ''), String(body.username ?? ''), String(body.password ?? ''));
    if (!login) throw new SourceError('informe o servidor, o usuário e a senha', 400);
    const kind: XtreamKind = body.kind === 'vod' ? 'vod' : 'live';
    const ids = Array.isArray(body.categories) ? body.categories.filter((id): id is string => typeof id === 'string' && /^\d{1,12}$/.test(id)).slice(0, 1000) : null;
    return { login, kind, categories: ids && ids.length > 0 ? ids : null };
  }
  const login = /^https?:\/\//i.test(raw) ? xtreamFromListUrl(raw) : null;
  return login ? { login, kind: 'live', categories: null } : null;
};

/** Nome do canal-lista: o arquivo do link (`br.m3u` → "IPTV br") ou o host quando o caminho não diz nada. */
export const nameOfUrl = (url: string): string => {
  const { hostname, pathname } = new URL(url);
  const file = decodeURIComponent(pathname.split('/').filter(Boolean).pop() ?? '').replace(/\.m3u8?$/i, '');
  return `IPTV ${file && !/^(?:playlist|index|get|list)$/i.test(file) ? file : hostname}`.slice(0, 80);
};

/** Número estável por link (50 bits de SHA-1): o mesmo canal mantém o id entre atualizações, sem depender da ordem da lista. */
const messageIdOf = (url: string): string => String(BigInt(`0x${createHash('sha1').update(url).digest('hex').slice(0, 13)}`));

/**
 * Lista no padrão Xtream (`/live/usuario/senha/123.ts` ou sem extensão) entrega MPEG-TS cru, que o navegador não toca;
 * o mesmo painel serve HLS trocando a extensão por `.m3u8`.
 */
export const preferHls = (raw: string): string => {
  try {
    const url = new URL(raw);
    const m = /^(\/(?:live\/)?[^/]+\/[^/]+\/\d+)(?:\.ts)?$/.exec(url.pathname);
    if (!m) return raw;
    url.pathname = `${m[1]}.m3u8`;
    return url.href;
  } catch {
    return raw;
  }
};

export const toItems = (entries: IptvEntry[]): NewTelegramItem[] => {
  const seen = new Set<string>();
  const items: NewTelegramItem[] = [];
  for (const source of entries) {
    const entry = { ...source, url: preferHls(source.url) };
    const messageId = messageIdOf(entry.url);
    const fileRef = withHints(entry.url, { referrer: entry.referrer ?? undefined, userAgent: entry.userAgent ?? undefined });
    if (seen.has(messageId)) continue;
    seen.add(messageId);
    items.push({
      messageId,
      caption: entry.group ? `${entry.name}\n${entry.group}` : entry.name,
      fileRef,
      thumbnailUrl: entry.logo,
      durationSeconds: null,
      supportsStreaming: true,
    });
  }
  return items;
};

/** Link sem extensão de arquivo de vídeo (`.m3u8`, `/play/123`) é HLS; o cliente decide só com isto, antes de abrir o stream. */
export const isHlsRef = (fileRef: string): boolean => {
  try {
    return !NO_VIDEO_EXT.test(new URL(fileRef).pathname);
  } catch {
    return false;
  }
};

const urlOrThrow = (handle: string): string => {
  const url = urlOfHandle(handle);
  if (!url) throw new SourceError('lista de IPTV inválida', 400);
  return url;
};

/** Lista M3U de IPTV como canal; cada canal da lista é um item. A lista é do usuário: nada dela vem embutido no app. */
export const iptvSource: FileSource = {
  mode: 'iptv',

  // O link da lista pode levar usuário e senha do provedor na query: nunca vira link clicável na tela.
  link: () => null,

  async resolve(input) {
    const raw = input.trim();
    const xtream = parseXtreamInput(raw);
    if (xtream) {
      await checkLogin(xtream.login);
      return { handle: handleOfXtream(xtream), name: `${new URL(xtream.login.base).hostname} · ${KIND_LABEL[xtream.kind]}`.slice(0, 80) };
    }
    if (!/^https?:\/\//i.test(raw)) throw new SourceError('cole o link da lista M3U ou o endereço, usuário e senha do servidor', 400);
    const { entries } = await fetchPlaylist(raw);
    const url = new URL(raw).href;
    return { handle: handleOfUrl(url), name: `${nameOfUrl(url)} (${toItems(entries).length})` };
  },

  async list(handle) {
    const xtream = xtreamOfHandle(handle);
    if (xtream) return toItems(await listXtream(xtream.login, xtream.kind, xtream.categories));
    return toItems((await fetchPlaylist(urlOrThrow(handle))).entries);
  },

  play: ({ fileRef, range }) => {
    const { url, hints } = splitHints(fileRef);
    return serveStream(url, range, hints);
  },

  thumb: (item) => (item.thumbnailUrl ? downloadThumb(item.thumbnailUrl) : Promise.resolve(null)),
};

export const registerIptv = (): void => {
  registerSource(iptvSource);
  registerDescriptor({
    id: 'iptv',
    title: 'IPTV',
    description: 'Entre com o endereço, usuário e senha do seu servidor IPTV (Xtream Codes) ou cole o link de uma lista M3U. Canais ao vivo e filmes viram canais do app. O app não traz nenhuma lista nem servidor.',
    icon: 'play',
    fields: [],
    ownCard: true,
    add: {
      mode: 'iptv',
      label: 'link da lista M3U ou do servidor IPTV',
      placeholder: 'https://exemplo.com/lista.m3u',
      hint: 'Para servidor com usuário e senha, use o cartão IPTV em Conexões. Até 3.000 itens por canal, só endereços públicos. Use só o que você tem direito de assistir.',
    },
    configured: () => true,
    connected: () => true,
  });
};
