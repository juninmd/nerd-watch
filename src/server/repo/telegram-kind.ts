import type { Database } from 'bun:sqlite';

export type ChannelKind = 'channel' | 'group' | 'forum';

export const isChannelKind = (value: unknown): value is ChannelKind => value === 'channel' || value === 'group' || value === 'forum';

/** Grava (ou corrige) o tipo do canal; o Telegram é a fonte da verdade, então o valor novo sempre vence. */
export const setChannelKind = (db: Database, channelId: string, kind: ChannelKind): void => {
  db.query('INSERT INTO telegram_channel_kind (channel_id, kind) VALUES (?, ?) ON CONFLICT (channel_id) DO UPDATE SET kind = excluded.kind').run(channelId, kind);
};

/** Tipos de todos os canais numa query só; canal ausente do mapa ainda não teve o tipo descoberto. */
export const channelKinds = (db: Database): Map<string, ChannelKind> => {
  const rows = db.query<{ channel_id: string; kind: ChannelKind }, []>('SELECT channel_id, kind FROM telegram_channel_kind').all();
  return new Map(rows.map((r) => [r.channel_id, r.kind]));
};
