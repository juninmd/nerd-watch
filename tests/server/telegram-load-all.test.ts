import { afterEach, beforeEach, describe, expect, spyOn, test } from 'bun:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { config } from '../../src/server/config/config.ts';
import { openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { TelegramFloodWaitError } from '../../src/server/providers/telegram/flood-wait.ts';
import * as personal from '../../src/server/providers/telegram/personal.ts';
import * as personalInfo from '../../src/server/providers/telegram/personal-info.ts';
import { PUBLIC_DEFAULT_RETRY_SECONDS, publicRetryAfter } from '../../src/server/providers/telegram/public.ts';
import { getTelegramChannel, listTelegramItems, updateChannelCursor, upsertTelegramChannel, upsertTelegramItems } from '../../src/server/repo/telegram.ts';
import { telegramRoutes } from '../../src/server/routes/telegram.ts';
import { fetchNewerItems, REFRESH_PAGE_DELAY_MS } from '../../src/server/telegram/history.ts';
import { resetThumbRetries } from '../../src/server/telegram/item-thumbs.ts';
import { photoStore } from '../../src/server/telegram/photos.ts';
import type { TelegramChannelMode } from '../../src/server/types.ts';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 7, 7, 7]);
const originalTelegramConfig = { ...config.telegram };
const originalFetch = globalThis.fetch;
const originalDir = photoStore.dir;
let dir: string;
const spies: Array<{ mockRestore: () => void }> = [];

beforeEach(() => {
  resetThumbRetries();
  dir = mkdtempSync(join(tmpdir(), 'nw-load-all-'));
  photoStore.dir = () => dir;
  Object.assign(config.telegram, { botToken: undefined, apiId: 1, apiHash: 'x'.repeat(32), session: 'fake' });
  spies.push(spyOn(personalInfo, 'fetchPersonalChannelInfo').mockResolvedValue({ title: null, description: null, photo: null }));
  spies.push(spyOn(personalInfo, 'fetchPersonalThumbs').mockImplementation(async (_h, ids) => new Map(ids.map((id) => [id, PNG]))));
});

afterEach(() => {
  for (const spy of spies.splice(0)) spy.mockRestore();
  globalThis.fetch = originalFetch;
  photoStore.dir = originalDir;
  Object.assign(config.telegram, originalTelegramConfig);
  rmSync(dir, { recursive: true, force: true });
});

const item = (id: number) => ({ messageId: String(id), caption: `v${id}`, durationSeconds: 60, postedAt: '2026-10-01T00:00:00.000Z' });
const range = (from: number, to: number) => Array.from({ length: from - to + 1 }, (_, i) => from - i);

const setup = (mode: TelegramChannelMode, handle: string, stored: number[], cursor: string | null) => {
  const db = openDb(':memory:');
  resetDbForTests(db);
  const channel = upsertTelegramChannel(db, { handle, mode });
  upsertTelegramItems(db, channel.id, stored.map(item));
  if (cursor) updateChannelCursor(db, channel.id, cursor);
  return { db, channel };
};

/** Canal no Telegram com vídeos `1..top`, servido como o `getMessages` da conta pessoal (100 por página, do mais novo). */
const telegramWith = (top: number) => {
  const spy = spyOn(personal, 'fetchPersonalVideoPage').mockImplementation(async (_handle, opts = {}) => {
    const start = opts.before ? Number(opts.before) - 1 : top;
    const ids = range(start, Math.max(1, start - 99)).filter((id) => id >= 1);
    return { items: ids.map(item), exhausted: ids.at(-1) === 1, oldestId: ids.length ? String(Math.min(...ids)) : null };
  });
  spies.push(spy);
  return spy;
};

const loadMore = (id: string) => telegramRoutes.request(`/channels/${id}/load-more`, { method: 'POST' });

describe('load-more: espera pedida pelo Telegram', () => {
  test('FLOOD_WAIT acima do teto: 429 com Retry-After, cursor parado, e a chamada seguinte continua do mesmo ponto', async () => {
    const { db, channel } = setup('personal', 'cine_ch', range(300, 201), '201');
    const page = telegramWith(300);
    page.mockRejectedValueOnce(new TelegramFloodWaitError(45));
    const res = await loadMore(channel.id);
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('45');
    expect(getTelegramChannel(db, channel.id)?.cursor).toBe('201');
    const again = await loadMore(channel.id);
    expect(again.status).toBe(200);
    expect(page.mock.calls.at(-1)?.[1]).toEqual({ before: '201' });
    expect(((await again.json()) as { added: number }).added).toBe(100);
  });

  test('prévia pública respondendo 429: vira o mesmo 429 com o Retry-After do t.me (ou um minuto sem ele)', async () => {
    const { channel } = setup('public', 'canalteste', [101], '101');
    globalThis.fetch = (async () => new Response('devagar', { status: 429, headers: { 'Retry-After': '17' } })) as unknown as typeof fetch;
    const res = await loadMore(channel.id);
    expect(res.status).toBe(429);
    expect(res.headers.get('Retry-After')).toBe('17');

    globalThis.fetch = (async () => new Response('devagar', { status: 429 })) as unknown as typeof fetch;
    expect((await loadMore(channel.id)).headers.get('Retry-After')).toBe(String(PUBLIC_DEFAULT_RETRY_SECONDS));
  });

  test('publicRetryAfter só aceita segundos inteiros positivos', () => {
    expect(publicRetryAfter('30')).toBe(30);
    for (const bad of [null, '', '0', '-3', 'Wed, 21 Oct 2026 07:28:00 GMT', '1.5']) expect(publicRetryAfter(bad)).toBe(PUBLIC_DEFAULT_RETRY_SECONDS);
  });

  test('o canal inteiro (1200 vídeos) chega em 12 chamadas e a 13ª nem pergunta ao Telegram', async () => {
    const { db, channel } = setup('personal', 'cine_ch', [], null);
    const page = telegramWith(1200);
    let exhausted = false;
    let calls = 0;
    while (!exhausted && calls < 50) {
      exhausted = ((await (await loadMore(channel.id)).json()) as { exhausted: boolean }).exhausted;
      calls++;
    }
    expect(calls).toBe(12);
    expect(listTelegramItems(db, channel.id)).toHaveLength(1200);
    const after = page.mock.calls.length;
    expect(((await (await loadMore(channel.id)).json()) as { added: number }).added).toBe(0);
    expect(page.mock.calls.length).toBe(after);
  });
});

describe('fetchNewerItems: só o que é mais novo que o último vídeo guardado', () => {
  const noSleep = () => {
    const waits: number[] = [];
    return { waits, sleep: async (ms: number) => void waits.push(ms) };
  };

  test('250 vídeos novos: lê para trás até encostar no que já tinha (3 páginas, com pausa entre elas), sem buraco', async () => {
    const { db, channel } = setup('personal', 'cine_ch', range(500, 1), 'end');
    const page = telegramWith(750);
    const { waits, sleep } = noSleep();
    const found = await fetchNewerItems(db, channel, { sleep });
    expect(page).toHaveBeenCalledTimes(3);
    expect(waits).toEqual([REFRESH_PAGE_DELAY_MS, REFRESH_PAGE_DELAY_MS]);
    upsertTelegramItems(db, channel.id, found);
    expect(listTelegramItems(db, channel.id)).toHaveLength(750);
  });

  test('nada novo (ou só alguns): uma página só', async () => {
    const { db, channel } = setup('personal', 'cine_ch', range(500, 1), 'end');
    const page = telegramWith(530);
    await fetchNewerItems(db, channel, noSleep());
    expect(page).toHaveBeenCalledTimes(1);
  });

  test('canal sem nada guardado lê só o topo (o resto é do cursor), e o teto de páginas segura uma lacuna enorme', async () => {
    const empty = setup('personal', 'cine_ch', [], null);
    const page = telegramWith(5000);
    await fetchNewerItems(empty.db, empty.channel, noSleep());
    expect(page).toHaveBeenCalledTimes(1);

    const old = setup('personal', 'cine_ch', [1], 'end');
    page.mockClear();
    await fetchNewerItems(old.db, old.channel, { ...noSleep(), maxPages: 4 });
    expect(page).toHaveBeenCalledTimes(4);
  });

  test('POST /refresh usa a leitura incremental: canal completo ganha só os vídeos novos', async () => {
    const { db, channel } = setup('personal', 'cine_ch', range(200, 1), 'end');
    telegramWith(320);
    const res = await telegramRoutes.request(`/channels/${channel.id}/refresh`, { method: 'POST' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ itemCount: 320 });
    expect(listTelegramItems(db, channel.id)).toHaveLength(320);
  }, 10_000);
});
