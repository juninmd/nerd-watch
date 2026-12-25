import { Hono } from 'hono';
import { telegramPersonalEnabled } from '../config/config.ts';
import { getDb } from '../db/database.ts';
import { guardInput, readJsonObject } from '../http/json-body.ts';
import { hasControlChar } from '../lib/text-guards.ts';
import { PrivateChannelNotFoundError } from '../providers/telegram/peer.ts';
import { TelegramFloodWaitError, floodWaitResponse } from '../providers/telegram/flood-wait.ts';
import { TelegramPersonalNotConfiguredError } from '../providers/telegram/personal.ts';
import { TelegramChannelNotFoundError } from '../providers/telegram/public.ts';
import { fetchPersonalChannelMeta } from '../providers/telegram/personal-meta.ts';
import { getTelegramChannel } from '../repo/telegram.ts';
import { setChannelKind } from '../repo/telegram-kind.ts';
import { getChannelMeta, replaceChannelMeta } from '../repo/telegram-topics.ts';
import { hasHistory, loadMoreHistory, searchHistory } from '../telegram/history.ts';
import { itemDto } from '../telegram/channel-dto.ts';
import { loadLinkedTitles } from '../repo/telegram-links.ts';

export const SEARCH_MAX_CHARS = 100;

/** Rotas de histórico do canal: montadas em `/channels` pelo roteador do Telegram. */
export const telegramHistoryRoutes = new Hono();

/** Traduz as falhas do Telegram para o mesmo vocabulário de status das outras rotas do canal. */
const failure = (err: unknown): { error: string; status: 404 | 501 | 502 } => {
  if (err instanceof TelegramPersonalNotConfiguredError) return { error: err.message, status: 501 };
  if (err instanceof PrivateChannelNotFoundError || err instanceof TelegramChannelNotFoundError) return { error: err.message, status: 404 };
  return { error: 'não foi possível ler o Telegram agora', status: 502 };
};

telegramHistoryRoutes.post('/:id/load-more', async (c) => {
  const db = await getDb();
  const channel = getTelegramChannel(db, c.req.param('id'));
  if (!channel) return c.json({ error: 'canal não encontrado' }, 404);
  if (!hasHistory(channel.mode)) return c.json({ error: `o modo "${channel.mode}" não tem histórico para carregar (o bot só recebe o que for postado a partir de agora)` }, 501);
  if (channel.mode === 'personal' && !telegramPersonalEnabled()) return c.json({ error: 'conta pessoal do Telegram não configurada — entre com o QR code em Conexões' }, 501);
  try {
    const outcome = await loadMoreHistory(db, channel);
    if (!outcome.ok) return c.json({ error: outcome.error }, outcome.status);
    const { rows, ...counts } = outcome.value;
    const titles = loadLinkedTitles(db, rows.flatMap((r) => (r.title_id ? [r.title_id] : [])));
    // Mais recente primeiro, como no detalhe do canal (a prévia pública vem na ordem contrária da conta pessoal).
    const newestFirst = [...rows].sort((a, b) => Number(b.message_id) - Number(a.message_id));
    return c.json({ ...counts, items: newestFirst.map((r) => itemDto(channel, r, titles)) });
  } catch (err) {
    if (err instanceof TelegramFloodWaitError) return floodWaitResponse(c, err);
    const { error, status } = failure(err);
    return c.json({ error }, status);
  }
});

telegramHistoryRoutes.post('/:id/search', (c) =>
  guardInput(c, async () => {
    const body = await readJsonObject(c);
    const query = typeof body.q === 'string' ? body.q.trim() : '';
    if (!query || query.length > SEARCH_MAX_CHARS || hasControlChar(query)) {
      return c.json({ error: `informe um texto de 1 a ${SEARCH_MAX_CHARS} caracteres` }, 400);
    }

    const db = await getDb();
    const channel = getTelegramChannel(db, c.req.param('id'));
    if (!channel) return c.json({ error: 'canal não encontrado' }, 404);
    if (!hasHistory(channel.mode)) return c.json({ error: `o modo "${channel.mode}" não tem busca no Telegram (o bot só conhece o que recebeu)` }, 501);
    if (channel.mode === 'personal' && !telegramPersonalEnabled()) return c.json({ error: 'conta pessoal do Telegram não configurada — entre com o QR code em Conexões' }, 501);
    try {
      const outcome = await searchHistory(db, channel, query);
      return outcome.ok ? c.json(outcome.value) : c.json({ error: outcome.error }, outcome.status);
    } catch (err) {
      if (err instanceof TelegramFloodWaitError) return floodWaitResponse(c, err);
      const { error, status } = failure(err);
      return c.json({ error }, status);
    }
  }),
);

/** Tópicos do fórum e mensagens fixadas: só a conta pessoal enxerga (o modo público não expõe nenhum dos dois). */
telegramHistoryRoutes.post('/:id/sync-meta', async (c) => {
  const db = await getDb();
  const channel = getTelegramChannel(db, c.req.param('id'));
  if (!channel) return c.json({ error: 'canal não encontrado' }, 404);
  if (channel.mode !== 'personal') return c.json({ topics: [], pins: [], syncedAt: null });
  if (!telegramPersonalEnabled()) return c.json({ error: 'conta pessoal do Telegram não configurada — entre com o QR code em Conexões' }, 501);
  try {
    const { kind, ...meta } = await fetchPersonalChannelMeta(channel.handle);
    replaceChannelMeta(db, channel.id, meta);
    if (kind) setChannelKind(db, channel.id, kind);
    return c.json(getChannelMeta(db, channel.id));
  } catch (err) {
    if (err instanceof TelegramFloodWaitError) return floodWaitResponse(c, err);
    const { error, status } = failure(err);
    return c.json({ error }, status);
  }
});
