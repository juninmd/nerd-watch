import { type TelegramItemDto, telegramPlayUrl } from './api.ts';
import type { DockItem, QueueOrder } from './components/player-dock.ts';

/** Telegram não tem campo de título — usa a 1ª linha da legenda como título e o resto como descrição. */
export const itemTitle = (item: { messageId: string; caption?: string | null }, maxLen = 80): string => {
  const firstLine = item.caption?.split('\n').find((l) => l.trim().length > 0);
  return firstLine ? firstLine.trim().slice(0, maxLen) : `Vídeo — mensagem ${item.messageId}`;
};

export const itemDescription = (item: Pick<TelegramItemDto, 'caption'>): string | null => {
  if (!item.caption) return null;
  const rest = item.caption
    .split('\n')
    .filter((l) => l.trim().length > 0)
    .slice(1)
    .join('\n')
    .trim();
  return rest || null;
};

export const watchPath = (channelId: string, messageId: string): string => `/watch/${channelId}/${messageId}`;

export const toDockItem = (channel: { titleId: string; title: string }, item: TelegramItemDto): DockItem => ({
  key: `${channel.titleId}:${item.messageId}`,
  src: telegramPlayUrl(channel.titleId, item.messageId),
  title: itemTitle(item),
  subtitle: channel.title,
  poster: item.thumbnailUrl,
  channelId: channel.titleId,
  messageId: item.messageId,
  durationSeconds: item.durationSeconds,
  route: watchPath(channel.titleId, item.messageId),
  embedUrl: item.embedUrl ?? null,
});

/**
 * Próximo canal para sugerir ao fim de um: o seguinte na ordem da lista (volta ao início no fim da lista),
 * pulando canais sem vídeo. Null quando não há nenhum outro com vídeos.
 */
export const pickNextChannel = <T extends { titleId: string; itemCount: number }>(channels: T[], currentId: string): T | null => {
  const at = channels.findIndex((c) => c.titleId === currentId);
  for (let step = 1; step < channels.length; step++) {
    const candidate = channels[(at + step + channels.length) % channels.length];
    if (candidate && candidate.titleId !== currentId && candidate.itemCount > 0) return candidate;
  }
  return null;
};

const NATURAL = new Intl.Collator('pt-BR', { numeric: true, sensitivity: 'base' });
const SEASON_EP_RE = /\b[ST]0*(\d{1,3})[\s._-]*E0*(\d{1,4})\b/i;
const X_EP_RE = /\b0*(\d{1,2})x0*(\d{1,4})\b/i;
const SEASON_ONLY_RE = /\b(?:temporada|season|temp\.?)\s*0*(\d{1,3})\b/i;
const EP_WORD_RE = /\b(?:epis[oó]dio|episode|ep\.?|cap[ií]tulo|cap\.?|aula|parte|part|pt\.?)\s*#?\s*0*(\d{1,4})\b/i;
const E_SHORT_RE = /\bE0*(\d{1,4})\b/i;
const BRACKET_OR_HASH_RE = /(?:^|\s)[#[](?:ep\.?\s*)?0*(\d{1,4})(?:\]|\b)/i;
const LEADING_NUM_RE = /^0*(\d{1,3})\s*[-–—.):]\s/;

export interface EpisodeKey {
  season: number;
  episode: number;
}

/** Extrai (temporada, episódio) da legenda para ordenar séries/animes mesmo quando postados fora de ordem no Telegram. */
export const parseEpisodeKey = (caption: string): EpisodeKey | null => {
  const firstLine = caption.split('\n').find((l) => l.trim().length > 0)?.trim() ?? '';
  const se = SEASON_EP_RE.exec(caption) ?? X_EP_RE.exec(caption);
  if (se) return { season: Number(se[1]), episode: Number(se[2]) };

  const seasonMatch = SEASON_ONLY_RE.exec(caption);
  const season = seasonMatch ? Number(seasonMatch[1]) : 1;
  const ep =
    EP_WORD_RE.exec(caption) ??
    E_SHORT_RE.exec(caption) ??
    BRACKET_OR_HASH_RE.exec(caption) ??
    LEADING_NUM_RE.exec(firstLine);
  return ep ? { season, episode: Number(ep[1]) } : null;
};

const compareEpisodes = <T extends { messageId: string; caption?: string | null }>(a: T, b: T): number => {
  const ka = a.caption ? parseEpisodeKey(a.caption) : null;
  const kb = b.caption ? parseEpisodeKey(b.caption) : null;
  if (ka && kb) {
    if (ka.season !== kb.season) return ka.season - kb.season;
    if (ka.episode !== kb.episode) return ka.episode - kb.episode;
  } else if (ka || kb) {
    return ka ? -1 : 1;
  }
  const titleCmp = a.caption && b.caption ? NATURAL.compare(itemTitle(a), itemTitle(b)) : 0;
  return titleCmp !== 0 ? titleCmp : Number(a.messageId) - Number(b.messageId);
};

/** Ordena por episódio (legenda + ordem natural) ou pelo id da mensagem (`newest` / `oldest`). Não altera a lista original. */
export const orderItems = <T extends { messageId: string; caption?: string | null }>(items: T[], order: QueueOrder): T[] => {
  if (order === 'episodes') return [...items].sort(compareEpisodes);
  const sorted = [...items].sort((a, b) => Number(a.messageId) - Number(b.messageId));
  return order === 'newest' ? sorted.reverse() : sorted;
};
