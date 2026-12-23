import type { Database } from 'bun:sqlite';
import { config } from '../config/config.ts';
import { getDb } from '../db/database.ts';
import { getTelegramChannelByHandle, upsertTelegramItems } from '../repo/telegram.ts';
import { getChannelPostUpdates, telegramBotEnabled, type TgVideoMessage } from '../providers/telegram/bot.ts';

/**
 * Loop de long polling em background: só grava posts de canais que o usuário já cadastrou em modo 'bot'
 * pela UI (`POST /api/telegram/channels`) — posts de outros chats onde o bot também esteja são ignorados.
 * Offset não é persistido entre restarts (fica em memória); reprocessar updates antigos é inofensivo porque
 * `upsertTelegramItems` é idempotente por (channel_id, message_id).
 */
let current: { token: string | undefined; stop: AbortController } | null = null;

const sleepBackoff = (ms: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve) => {
    const done = (): void => {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    timer.unref?.();
    signal.addEventListener('abort', done);
  });

const storePost = (db: Database, post: TgVideoMessage): void => {
  const handle = post.chat.username;
  if (!handle) return; // canal sem @username público não dá pra casar com o que foi cadastrado
  const channel = getTelegramChannelByHandle(db, handle);
  if (channel?.mode !== 'bot') return;

  upsertTelegramItems(
    db,
    channel.id,
    [
      {
        messageId: String(post.message_id),
        caption: post.caption ?? null,
        durationSeconds: post.video.duration ?? null,
        postedAt: new Date(post.date * 1000).toISOString(),
        fileRef: post.video.file_id,
      },
    ],
    false,
  );
};

/** O offset é do loop, não do módulo: ele só vale para o bot que emitiu os updates. */
const loop = async (signal: AbortSignal): Promise<void> => {
  let offset = 0;
  try {
    const db = await getDb();
    while (!signal.aborted) {
      try {
        const { nextOffset, posts } = await getChannelPostUpdates(offset, signal);
        if (signal.aborted) return;
        offset = nextOffset;
        for (const post of posts) storePost(db, post);
      } catch (err) {
        if (signal.aborted) return;
        // Token revogado, 409 de outro consumidor do getUpdates, falha de rede: sem log isso é um poller
        // morto e silencioso — canais em modo bot simplesmente param de ganhar vídeos, sem nenhum sinal em lugar nenhum.
        console.error('[telegram bot-poller] falhou:', err instanceof Error ? err.message : err);
        await sleepBackoff(5000, signal);
      }
    }
  } finally {
    if (current?.stop.signal === signal) current = null;
  }
};

/**
 * Um loop por vez: dois `getUpdates` juntos rendem 409 do Telegram. Parar cancela o long polling em voo, e
 * trocar o token do bot recomeça o loop do zero.
 */
export const startTelegramBotPoller = (): void => {
  if (!telegramBotEnabled()) return;
  const token = config.telegram.botToken;
  if (current?.token === token) return;
  stopTelegramBotPoller();
  const stop = new AbortController();
  current = { token, stop };
  void loop(stop.signal);
};

export const stopTelegramBotPoller = (): void => {
  current?.stop.abort();
  current = null;
};
