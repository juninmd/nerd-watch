import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { config } from '../../src/server/config/config.ts';
import { openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { startTelegramBotPoller, stopTelegramBotPoller } from '../../src/server/telegram/bot-poller.ts';

const realFetch = globalThis.fetch;
const realToken = config.telegram.botToken;
let open: string[];
let offsets: string[];
let reply: ((body: unknown) => void) | null;

beforeEach(async () => {
  resetDbForTests(await openDb(':memory:'));
  open = [];
  offsets = [];
  reply = null;
  config.telegram.botToken = '1:AAA';
  // Long polling: a resposta só vem quando o teste manda, ou quando o pedido é cancelado.
  globalThis.fetch = ((input: URL, init?: RequestInit) =>
    new Promise((resolve, reject) => {
      const id = String(input);
      open.push(id);
      offsets.push(new URL(id).searchParams.get('offset') ?? '');
      const leave = () => open.splice(open.indexOf(id), 1);
      reply = (result) => {
        leave();
        resolve(new Response(JSON.stringify({ ok: true, result })));
      };
      init?.signal?.addEventListener('abort', () => {
        leave();
        reject(new Error('abortado'));
      });
    })) as unknown as typeof fetch;
});

afterEach(() => {
  stopTelegramBotPoller();
  globalThis.fetch = realFetch;
  config.telegram.botToken = realToken;
  resetDbForTests();
});

const settle = () => Bun.sleep(20);

describe('poller do bot do Telegram', () => {
  test('parar e religar durante o long polling deixa um só pedido aberto', async () => {
    startTelegramBotPoller();
    await settle();
    stopTelegramBotPoller();
    startTelegramBotPoller();
    await settle();
    expect(open).toHaveLength(1);
  });

  test('parar cancela o pedido em voo', async () => {
    startTelegramBotPoller();
    await settle();
    stopTelegramBotPoller();
    await settle();
    expect(open).toHaveLength(0);
  });

  test('ligar duas vezes com o mesmo token não abre outro loop', async () => {
    startTelegramBotPoller();
    startTelegramBotPoller();
    await settle();
    expect(open).toHaveLength(1);
  });

  test('trocar o token recomeça do zero: o offset era do outro bot', async () => {
    startTelegramBotPoller();
    await settle();
    reply?.([{ update_id: 900 }]);
    await settle();
    expect(offsets.at(-1)).toBe('901');

    config.telegram.botToken = '2:BBB';
    startTelegramBotPoller();
    await settle();
    expect(open).toHaveLength(1);
    expect(open[0]).toContain('bot2:BBB');
    expect(offsets.at(-1)).toBe('0');
  });
});
