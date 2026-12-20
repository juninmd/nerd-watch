import { createHash } from 'node:crypto';
import type { NewTelegramItem } from '../../repo/telegram.ts';
import { registerDescriptor, registerSource } from '../sources/registry.ts';
import { type FileSource, SourceError } from '../sources/types.ts';
import { downloadThumb, fetchPlaylist } from './api.ts';
import type { IptvEntry } from './m3u.ts';
import { serveStream } from './proxy.ts';

const PREFIX = 'iptv:';
const NO_VIDEO_EXT = /\.(mp4|m4v|mkv|webm|mov|avi|ogv|ts|wmv|flv)$/i;

/** O link da lista é o próprio handle (a lista pode não ter nome nem id estável): `iptv:<base64url do link>`. */
export const handleOfUrl = (url: string): string => `${PREFIX}${Buffer.from(url).toString('base64url')}`;

export const urlOfHandle = (handle: string): string | null => {
  if (!handle.startsWith(PREFIX)) return null;
  const url = Buffer.from(handle.slice(PREFIX.length), 'base64url').toString('utf8');
  return /^https?:\/\//i.test(url) ? url : null;
};

/** Nome do canal-lista: o arquivo do link (`br.m3u` → "IPTV br") ou o host quando o caminho não diz nada. */
export const nameOfUrl = (url: string): string => {
  const { hostname, pathname } = new URL(url);
  const file = decodeURIComponent(pathname.split('/').filter(Boolean).pop() ?? '').replace(/\.m3u8?$/i, '');
  return `IPTV ${file && !/^(?:playlist|index|get|list)$/i.test(file) ? file : hostname}`.slice(0, 80);
};

/** Número estável por link (50 bits de SHA-1): o mesmo canal mantém o id entre atualizações, sem depender da ordem da lista. */
const messageIdOf = (url: string): string => String(BigInt(`0x${createHash('sha1').update(url).digest('hex').slice(0, 13)}`));

export const toItems = (entries: IptvEntry[]): NewTelegramItem[] => {
  const seen = new Set<string>();
  const items: NewTelegramItem[] = [];
  for (const entry of entries) {
    const messageId = messageIdOf(entry.url);
    if (seen.has(messageId)) continue;
    seen.add(messageId);
    items.push({
      messageId,
      caption: entry.group ? `${entry.name}\n${entry.group}` : entry.name,
      fileRef: entry.url,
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
    if (!/^https?:\/\//i.test(raw)) throw new SourceError('cole o link http(s) da lista M3U', 400);
    const { entries } = await fetchPlaylist(raw);
    const url = new URL(raw).href;
    return { handle: handleOfUrl(url), name: `${nameOfUrl(url)} (${toItems(entries).length})` };
  },

  async list(handle) {
    return toItems((await fetchPlaylist(urlOrThrow(handle))).entries);
  },

  play: ({ fileRef, range }) => serveStream(fileRef, range),

  thumb: (item) => (item.thumbnailUrl ? downloadThumb(item.thumbnailUrl) : Promise.resolve(null)),
};

export const registerIptv = (): void => {
  registerSource(iptvSource);
  registerDescriptor({
    id: 'iptv',
    title: 'IPTV (lista M3U)',
    description: 'Cole o link de uma lista M3U e cada canal vira um item para assistir ao vivo. O app não traz nenhuma lista.',
    icon: 'play',
    fields: [],
    add: {
      mode: 'iptv',
      label: 'link da lista M3U',
      placeholder: 'https://exemplo.com/lista.m3u',
      hint: 'Até 3.000 canais por lista, só endereços públicos. Toca HLS (.m3u8) e vídeo comum. Use listas legais e que você tem direito de assistir.',
    },
    configured: () => true,
    connected: () => true,
  });
};
