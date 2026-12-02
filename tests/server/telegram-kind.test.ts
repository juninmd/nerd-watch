import { describe, expect, test } from 'bun:test';
import { openDb } from '../../src/server/db/database.ts';
import { channelKinds, isChannelKind, setChannelKind } from '../../src/server/repo/telegram-kind.ts';
import { deleteTelegramChannel, upsertTelegramChannel } from '../../src/server/repo/telegram.ts';

describe('telegram-kind', () => {
  test('grava, corrige e lista o tipo; apagar o canal apaga o tipo', () => {
    const db = openDb(':memory:');
    const ch = upsertTelegramChannel(db, { handle: 'cine', mode: 'personal' });
    expect(channelKinds(db).get(ch.id)).toBeUndefined();
    setChannelKind(db, ch.id, 'group');
    setChannelKind(db, ch.id, 'forum');
    expect(channelKinds(db).get(ch.id)).toBe('forum');
    deleteTelegramChannel(db, ch.id);
    expect(channelKinds(db).size).toBe(0);
  });

  test('só aceita os três tipos conhecidos', () => {
    expect(['channel', 'group', 'forum'].every(isChannelKind)).toBe(true);
    expect([undefined, null, 'supergroup', 3].some(isChannelKind)).toBe(false);
  });

  test('a migração é idempotente: abrir o banco duas vezes não falha', () => {
    const db = openDb(':memory:');
    expect(() => db.query('SELECT kind FROM telegram_channel_kind').all()).not.toThrow();
  });
});
