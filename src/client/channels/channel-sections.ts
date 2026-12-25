import { GENERAL, type PinInfo, type TopicTab } from './channel-topics.ts';

type WithMessage = { messageId: string; thumbnailUrl?: string | null; postedAt?: string | null };

/** Vídeos cujo post está fixado no canal, na ordem em que o Telegram devolve as fixadas. */
export const pinnedVideos = <T extends WithMessage>(items: readonly T[], pins: readonly PinInfo[]): T[] => {
  const byId = new Map(items.map((i) => [i.messageId, i]));
  return pins.flatMap((p) => byId.get(p.messageId) ?? []);
};


export const pinnedPosts = <T extends WithMessage>(items: readonly T[], pins: readonly PinInfo[]): Array<{ pin: PinInfo; item: T | null }> => {
  const byId = new Map(items.map((i) => [i.messageId, i]));
  return pins.map((pin) => ({ pin, item: byId.get(pin.messageId) ?? null }));
};

export interface Playlist {
  tab: TopicTab;
  /** Capa: miniatura do vídeo mais recente do tópico. */
  cover: string | null;
  latestAt: string | null;
}

/** Tópicos como playlists: capa e data do vídeo mais recente de cada um. */
export const topicPlaylists = (items: ReadonlyArray<WithMessage & { topicId?: string | null }>, tabs: readonly TopicTab[]): Playlist[] =>
  tabs.map((tab) => {
    const inside = items.filter((i) => (i.topicId ?? GENERAL) === tab.id);
    const latest = inside.reduce<(typeof inside)[number] | null>((a, b) => (!a || (b.postedAt ?? '') > (a.postedAt ?? '') ? b : a), null);
    return { tab, cover: inside.find((i) => i.thumbnailUrl)?.thumbnailUrl ?? null, latestAt: latest?.postedAt ?? null };
  });
