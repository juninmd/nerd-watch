import { describe, expect, test } from 'bun:test';
import { buildChannelList } from '../../src/client/channels/channel-list.ts';
import { type LoadedPage, loadAllPages, MAX_BUSY_RETRIES, mergeOlderItems } from '../../src/client/channels/load-all.ts';
import { itemTitle } from '../../src/client/channels/telegram-items.ts';

type Item = { messageId: string; caption: string | null; postedAt: string; durationSeconds: number | null };

class RetryLater extends Error {
  constructor(readonly seconds: number) {
    super(`espere ${seconds} s`);
  }
}
class Busy extends Error {}

const classify = (err: unknown) => (err instanceof RetryLater ? { kind: 'retry-later' as const, seconds: err.seconds } : err instanceof Busy ? { kind: 'busy' as const } : null);

/**
 * Canal fictício de `total` vídeos (ids 1..total) servido de `pageSize` em `pageSize`, do mais novo pro mais antigo,
 * como o `load-more` do servidor. As legendas estão fora de ordem de propósito (episódio 1 postado depois do 900).
 */
const fakeChannel = (total: number, pageSize: number, script: Record<number, unknown> = {}) => {
  let cursor = total;
  let call = 0;
  const calls: number[] = [];
  const caption = (id: number) => `Episódio ${((id * 7919) % total) + 1}`;
  const item = (id: number): Item => ({
    messageId: String(id),
    caption: caption(id),
    postedAt: new Date(Date.UTC(2026, 0, 1) + id * 60_000).toISOString(),
    durationSeconds: id % 3 === 0 ? 5 * 60 : 24 * 60,
  });
  const fetchPage = async (): Promise<LoadedPage<Item>> => {
    const n = call++;
    calls.push(n);
    if (script[n]) throw script[n];
    const ids: number[] = [];
    for (let id = cursor; id > Math.max(0, cursor - pageSize); id--) ids.push(id);
    cursor = Math.max(0, cursor - pageSize);
    return { items: ids.map(item), added: ids.length, total: total - cursor, exhausted: cursor === 0 };
  };
  return { fetchPage, calls, item };
};

const fakeSleep = () => {
  const waits: number[] = [];
  return { waits, sleep: async (ms: number) => void waits.push(ms) };
};

describe('loadAllPages', () => {
  test('lê página por página até o fim do histórico, com pausa entre elas, e para sozinho', async () => {
    const ch = fakeChannel(1200, 100);
    const { waits, sleep } = fakeSleep();
    const pages: LoadedPage<Item>[] = [];
    const outcome = await loadAllPages({ fetchPage: ch.fetchPage, classify, onPage: (p) => pages.push(p), signal: new AbortController().signal, delayMs: 400, sleep });
    expect(outcome).toEqual({ kind: 'done', pages: 12 });
    expect(pages.flatMap((p) => p.items)).toHaveLength(1200);
    // Pausa entre páginas, nenhuma depois da última: o laço nunca dispara duas leituras seguidas.
    expect(waits).toEqual(Array(11).fill(400));
  });

  test('FLOOD_WAIT curto: espera o que o Telegram pediu e continua da mesma página, sem perder nada', async () => {
    const ch = fakeChannel(300, 100, { 1: new RetryLater(7) });
    const { waits, sleep } = fakeSleep();
    const told: number[] = [];
    const pages: LoadedPage<Item>[] = [];
    const outcome = await loadAllPages({ fetchPage: ch.fetchPage, classify, onPage: (p) => pages.push(p), onWait: (s) => told.push(s), signal: new AbortController().signal, delayMs: 400, sleep });
    expect(outcome).toEqual({ kind: 'done', pages: 3 });
    expect(told).toEqual([7]);
    expect(waits).toEqual([400, 7000, 400]);
    expect(new Set(pages.flatMap((p) => p.items.map((i) => i.messageId))).size).toBe(300);
  });

  test('FLOOD_WAIT longo demais: para e devolve quanto falta, em vez de segurar a tela ou insistir', async () => {
    const ch = fakeChannel(300, 100, { 1: new RetryLater(3600) });
    const { waits, sleep } = fakeSleep();
    const outcome = await loadAllPages({ fetchPage: ch.fetchPage, classify, onPage: () => {}, signal: new AbortController().signal, delayMs: 400, sleep });
    expect(outcome).toEqual({ kind: 'rate-limited', pages: 1, seconds: 3600 });
    expect(ch.calls).toHaveLength(2);
    expect(waits).toEqual([400]);
  });

  test('canal ocupado (409) espera e tenta de novo, com teto; erro comum para na hora', async () => {
    const busy = fakeChannel(200, 100, { 0: new Busy(), 1: new Busy() });
    const { sleep } = fakeSleep();
    expect(await loadAllPages({ fetchPage: busy.fetchPage, classify, onPage: () => {}, signal: new AbortController().signal, delayMs: 0, sleep })).toEqual({ kind: 'done', pages: 2 });

    const always = Object.fromEntries(Array.from({ length: MAX_BUSY_RETRIES + 1 }, (_, i) => [i, new Busy()]));
    const stuck = fakeChannel(200, 100, always);
    expect((await loadAllPages({ fetchPage: stuck.fetchPage, classify, onPage: () => {}, signal: new AbortController().signal, delayMs: 0, sleep })).kind).toBe('error');
    expect(stuck.calls).toHaveLength(MAX_BUSY_RETRIES + 1);

    const broken = fakeChannel(200, 100, { 0: new Error('não foi possível ler o Telegram agora') });
    expect(await loadAllPages({ fetchPage: broken.fetchPage, classify, onPage: () => {}, signal: new AbortController().signal, delayMs: 0, sleep })).toEqual({
      kind: 'error',
      pages: 0,
      message: 'não foi possível ler o Telegram agora',
    });
  });

  test('sair da tela cancela: a pausa acorda na hora e nenhuma página nova é pedida', async () => {
    const ch = fakeChannel(1200, 100);
    const ctrl = new AbortController();
    const outcome = await loadAllPages({
      fetchPage: ch.fetchPage,
      classify,
      // A tela fecha logo depois da 1ª página, no meio da pausa.
      onPage: () => void setTimeout(() => ctrl.abort(), 10),
      signal: ctrl.signal,
      // Pausa de verdade (60 s): se o cancelamento não a acordasse, o teste estouraria o tempo.
      delayMs: 60_000,
    });
    expect(outcome).toEqual({ kind: 'cancelled', pages: 1 });
    expect(ch.calls).toHaveLength(1);
  });

  test('cancelar durante uma espera do Telegram também não pede mais nada', async () => {
    const ch = fakeChannel(300, 100, { 1: new RetryLater(60) });
    const ctrl = new AbortController();
    const outcome = await loadAllPages({ fetchPage: ch.fetchPage, classify, onPage: () => {}, onWait: () => ctrl.abort(), signal: ctrl.signal, delayMs: 0 });
    expect(outcome).toEqual({ kind: 'cancelled', pages: 1 });
    expect(ch.calls).toHaveLength(2);
  });
});

describe('mergeOlderItems', () => {
  test('junta a página mais antiga no fim, do mais novo pro mais antigo, sem repetir e reaproveitando os objetos', () => {
    const a = { messageId: '30' };
    const b = { messageId: '20' };
    const found = { messageId: '5' }; // achado antes por busca
    const merged = mergeOlderItems([a, b, found], [{ messageId: '19' }, { messageId: '10' }, { messageId: '5' }]);
    expect(merged.map((i) => i.messageId)).toEqual(['30', '20', '19', '10', '5']);
    expect(merged[0]).toBe(a);
    expect(merged[1]).toBe(b);
  });

  test('página vazia devolve a mesma lista (nada a redesenhar)', () => {
    const list = [{ messageId: '1' }];
    expect(mergeOlderItems(list, [])).toBe(list);
  });
});

describe('ordem e filtros sobre o canal inteiro', () => {
  /** Lê o canal fictício inteiro pelo laço, juntando como a tela junta, e devolve a lista final. */
  const loadWhole = async (total: number) => {
    const ch = fakeChannel(total, 100);
    let items: Item[] = [];
    await loadAllPages({ fetchPage: ch.fetchPage, classify, onPage: (p) => (items = mergeOlderItems(items, p.items)), signal: new AbortController().signal, delayMs: 0, sleep: async () => {} });
    return items;
  };

  test('por nome: o episódio 1 vem primeiro mesmo tendo sido postado no meio do canal (número natural, não texto)', async () => {
    const items = await loadWhole(1200);
    const names = buildChannelList(items, 'name', 'all', [], '').matches.map((i) => itemTitle(i));
    expect(names).toHaveLength(1200);
    expect(names.slice(0, 3)).toEqual(['Episódio 1', 'Episódio 2', 'Episódio 3']);
    expect(names.at(-1)).toBe('Episódio 1200');
    expect(buildChannelList(items, 'name-desc', 'all', [], '').matches[0]?.caption).toBe('Episódio 1200');
  });

  test('filtro de duração e busca contam o canal inteiro, não só a primeira página', async () => {
    const items = await loadWhole(1200);
    const short = buildChannelList(items, 'name', 'all', [], '', { duration: 'short', unwatched: false });
    expect(short.matches).toHaveLength(400);
    // "Só não assistidos" com 2 vistos: some exatamente o que foi visto.
    const watched = new Set(['3', '1200']);
    expect(buildChannelList(items, 'newest', 'all', [], '', { duration: 'any', unwatched: true }, (id) => watched.has(id)).matches).toHaveLength(1198);
    expect(buildChannelList(items, 'name', 'all', [], 'episódio 1199').matches.map((i) => i.caption)).toEqual(['Episódio 1199']);
  });

  test('ordenar de novo a mesma lista (digitar na busca) não reordena: devolve a ordem guardada', async () => {
    const items = await loadWhole(300);
    const first = buildChannelList(items, 'name', 'all', [], '').matches;
    expect(buildChannelList(items, 'name', 'all', [], '').matches).toBe(first);
    // Página nova = lista nova = ordenada de novo, com o vídeo novo no lugar certo.
    const more = mergeOlderItems(items, [{ messageId: '0', caption: 'Episódio 0', postedAt: '2025-12-31T00:00:00.000Z', durationSeconds: 60 }]);
    expect(buildChannelList(more, 'name', 'all', [], '').matches[0]?.caption).toBe('Episódio 0');
  });
});
