import { type TelegramItemDto, telegramPlayUrl } from '../api/index.ts';
import type { DockItem } from '../player/player-dock.ts';
import { compareEpisodeKeys, type EpisodeKey, episodeKeyOf } from './episode-key.ts';

/**
 * Telegram não tem campo de título — usa a 1ª linha da legenda como título e o resto como descrição.
 * Sem corte: a tela do canal e a de reprodução mostram a mensagem inteira (o layout quebra a linha).
 */
export const itemTitle = (item: { caption?: string | null; messageId: string; fileName?: string | null; postedAt?: string | null }): string => {
  const firstLine = item.caption?.split('\n').find((l) => l.trim().length > 0);
  if (firstLine) return firstLine.trim();
  // Sem legenda: o nome do arquivo (sem extensão) é melhor título que o id da mensagem.
  const file = item.fileName?.trim().replace(/\.[A-Za-z0-9]{2,5}$/, '').trim();
  if (file) return file;
  // Sem legenda nem arquivo: data + id distinguem os vídeos na lista (só o id não diz quando foi postado).
  const posted = item.postedAt ? new Date(item.postedAt) : null;
  return posted && !Number.isNaN(posted.getTime()) ? `Vídeo de ${posted.toLocaleDateString('pt-BR')} · mensagem ${item.messageId}` : `Vídeo: mensagem ${item.messageId}`;
};

/** Legenda ou nome de arquivo = o vídeo já se identifica sozinho; vincular a um título só faz sentido sem isso (ou para manter um vínculo existente). */
export const needsTitleLink = (item: { caption?: string | null; fileName?: string | null; link?: unknown }): boolean =>
  Boolean(item.link) || !(item.caption?.trim() || item.fileName?.trim());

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

/** Nome do arquivo no Telegram (conta pessoal/bot preenchem; origem sem nome devolve null). */
export const itemFileName = (item: Pick<TelegramItemDto, 'fileName'>): string | null => item.fileName?.trim() || null;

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
  hls: item.hls === true,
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

export type ItemOrder = 'newest' | 'oldest' | 'name' | 'name-desc' | 'episodes' | 'shortest' | 'longest';

/**
 * Ordena por data de postagem (`postedAt`; sem data cai para o id da mensagem, que cresce com o tempo) ou por nome
 * (título, sem acento, com números naturais) ou por episódio (temporada/episódio lidos da legenda; empate e vídeo
 * sem número seguem por nome e, por fim, do mais antigo ao mais novo) ou por duração (sem duração vai pro fim). Não altera
 * a lista original.
 */
export const orderItems = <
  T extends { messageId: string; postedAt?: string | null; caption?: string | null; fileName?: string | null; durationSeconds?: number | null },
>(
  items: T[],
  order: ItemOrder,
): T[] => {
  const name = (i: T) => normalizeSearch(itemTitle({ ...i, caption: i.caption ?? null }));
  if (order === 'name' || order === 'name-desc') {
    const sorted = [...items].sort((a, b) => name(a).localeCompare(name(b), 'pt-BR', { numeric: true }) || Number(a.messageId) - Number(b.messageId));
    return order === 'name' ? sorted : sorted.reverse();
  }
  if (order === 'shortest' || order === 'longest') {
    const sign = order === 'shortest' ? 1 : -1;
    const secs = (i: T) => (i.durationSeconds && i.durationSeconds > 0 ? i.durationSeconds : null);
    // Empate e vídeo sem duração ficam na ordem de postagem (sort estável sobre "mais antigos primeiro").
    return orderItems(items, 'oldest').sort((a, b) => {
      const da = secs(a);
      const db = secs(b);
      if (da === null || db === null) return da === db ? 0 : da === null ? 1 : -1;
      return sign * (da - db);
    });
  }
  if (order === 'episodes') {
    // Chave calculada uma vez por vídeo: o sort compara cada um várias vezes.
    const keys = new Map<T, { ep: EpisodeKey | null; name: string }>(items.map((i) => [i, { ep: episodeKeyOf(i), name: name(i) }]));
    const k = (i: T) => keys.get(i) ?? { ep: null, name: '' };
    // Parte do "mais antigos primeiro": o sort é estável, então o empate final fica na ordem de postagem.
    return orderItems(items, 'oldest').sort((a, b) => compareEpisodeKeys(k(a).ep, k(b).ep) || k(a).name.localeCompare(k(b).name, 'pt-BR', { numeric: true }));
  }
  const time = (i: T) => {
    const t = i.postedAt ? Date.parse(i.postedAt) : Number.NaN;
    return Number.isFinite(t) ? t : null;
  };
  const sorted = [...items].sort((a, b) => {
    const ta = time(a);
    const tb = time(b);
    if (ta !== null && tb !== null && ta !== tb) return ta - tb;
    return Number(a.messageId) - Number(b.messageId);
  });
  return order === 'newest' ? sorted.reverse() : sorted;
};

/** Minúsculas, sem acento e sem espaços repetidos: "Pânico  na TV" casa com "panico". */
export const normalizeSearch = (text: string): string => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();

/** Busca na legenda (título e descrição): todas as palavras digitadas precisam aparecer, em qualquer ordem. Sem texto devolve a lista. */
export const filterItems = <T extends { caption: string | null }>(items: T[], query: string): T[] => {
  const words = normalizeSearch(query).split(' ').filter(Boolean);
  if (words.length === 0) return items;
  return items.filter((item) => {
    const text = normalizeSearch(item.caption ?? '');
    return words.every((word) => text.includes(word));
  });
};

/** Data de upload para o card ("17 nov. 2026"); `iso` vai no atributo datetime. Data inválida ou ausente = sem linha. */
export const uploadDate = (postedAt: string | null | undefined): { label: string; iso: string } | null => {
  if (!postedAt) return null;
  const d = new Date(postedAt);
  if (Number.isNaN(d.getTime())) return null;
  return { label: d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }), iso: d.toISOString() };
};

export type VideoFact = { kind: 'file'; label: string } | { kind: 'posted'; label: string; iso: string };

/** Linhas do card de vídeo: nome do arquivo e data de upload. Sem nenhum dos dois, lista vazia (nada de linha em branco). */
export const videoFacts = (item: Pick<TelegramItemDto, 'fileName' | 'postedAt'>): VideoFact[] => {
  const facts: VideoFact[] = [];
  const file = itemFileName(item);
  if (file) facts.push({ kind: 'file', label: file });
  const posted = uploadDate(item.postedAt);
  if (posted) facts.push({ kind: 'posted', ...posted });
  return facts;
};
