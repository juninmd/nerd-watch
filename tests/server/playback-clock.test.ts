import { beforeEach, describe, expect, test } from 'bun:test';
import { createPlaybackApi } from '../../src/client/api/playback.ts';
import { createPlaybackSync } from '../../src/client/player/playback-sync.ts';
import { openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { parsePlaybackEntry } from '../../src/server/repo/playback.ts';
import { playbackRoutes } from '../../src/server/routes/playback.ts';

/**
 * Dois aparelhos de verdade (o cliente de sincronização inteiro) contra a rota e o SQLite reais, com os relógios
 * fora de hora. O que se quer: quem assistiu por último vence, não quem tem o relógio mais adiantado.
 */
const HOUR = 60 * 60 * 1000;
const meta = { title: 'Episódio 3', subtitle: 'Série', poster: null, channelId: 'c1', messageId: '3', route: '/watch/c1/3' };

const memoryStorage = () => {
  const data = new Map<string, string>();
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

/** Aparelho com o relógio `skewMs` fora da hora certa. Os timers não disparam sozinhos: o teste chama flush/pull. */
const device = (skewMs: number) => {
  const now = () => Date.now() + skewMs;
  const api = createPlaybackApi(async (input, init) => playbackRoutes.request(input.replace('/api/playback', '') || '/', init), now);
  const sync = createPlaybackSync({ storage: memoryStorage(), api, now, setTimer: () => 0, clearTimer: () => undefined });
  return { sync, watch: (seconds: number) => sync.store.save('c1:3', seconds, 1400, meta), at: () => sync.store.get('c1:3')?.seconds };
};

const tick = () => Bun.sleep(5);

beforeEach(() => {
  resetDbForTests(openDb(':memory:'));
});

describe('continuar assistindo com relógio errado', () => {
  test('celular com o relógio 1 h atrasado: o que ele assistiu depois vence e chega na TV', async () => {
    const tv = device(0);
    const phone = device(-HOUR);
    await tv.sync.pull();
    await phone.sync.pull();

    tv.watch(600);
    await tv.sync.flush();
    await tick();
    await phone.sync.pull();
    expect(phone.at()).toBe(600);

    await tick();
    phone.watch(900);
    await phone.sync.flush();
    await tv.sync.pull();
    expect(tv.at()).toBe(900);
    // E o celular não volta para 600 na próxima sincronização.
    await phone.sync.pull();
    expect(phone.at()).toBe(900);
  });

  test('celular com o relógio 1 h adiantado não trava o que a TV assiste depois', async () => {
    const tv = device(0);
    const phone = device(HOUR);
    await tv.sync.pull();
    await phone.sync.pull();

    phone.watch(300);
    await phone.sync.flush();
    await tick();
    await tv.sync.pull();
    expect(tv.at()).toBe(300);

    await tick();
    tv.watch(700);
    await tv.sync.flush();
    await phone.sync.pull();
    expect(phone.at()).toBe(700);
    await tv.sync.pull();
    expect(tv.at()).toBe(700);
  });

  test('envio guardado sem rede chega depois sem passar na frente do que foi assistido no meio', async () => {
    const tv = device(0);
    const phone = device(-HOUR);
    await tv.sync.pull();
    await phone.sync.pull();
    // O celular assistiu até 200 e ficou sem rede; a TV assistiu depois até 800.
    phone.watch(200);
    await tick();
    tv.watch(800);
    await tv.sync.flush();
    await phone.sync.pull();
    expect(phone.at()).toBe(800);
  });

  test('linha gravada no futuro por um app antigo não trava as gravações novas', async () => {
    const old = await playbackRoutes.request('/c1:3', {
      method: 'PUT',
      body: JSON.stringify({ seconds: 100, duration: 1400, at: Date.now() + 5 * HOUR, meta }),
    });
    expect(((await old.json()) as { applied: boolean }).applied).toBe(true);
    const tv = device(0);
    tv.watch(500);
    await tv.sync.pull();
    const list = (await (await playbackRoutes.request('/')).json()) as { entries: Array<{ seconds: number }> };
    expect(list.entries[0]?.seconds).toBe(500);
  });

  test('o servidor traz o at para o relógio dele e recusa sentAt inválido', () => {
    const now = 1_000_000_000_000;
    const e = parsePlaybackEntry('c1:3', { seconds: 1, at: now - HOUR - 2000, sentAt: now - HOUR, meta }, now);
    expect(e.at).toBe(now - 2000);
    // Adiantado: nunca passa do agora do servidor.
    expect(parsePlaybackEntry('c1:3', { seconds: 1, at: now + HOUR, sentAt: now + HOUR - 10, meta }, now).at).toBe(now);
    expect(() => parsePlaybackEntry('c1:3', { seconds: 1, at: now, sentAt: 'ontem', meta }, now)).toThrow();
    expect(() => parsePlaybackEntry('c1:3', { seconds: 1, at: now + 3 * 24 * HOUR, sentAt: now, meta }, now)).toThrow();
  });
});
