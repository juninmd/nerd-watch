import type { Database } from 'bun:sqlite';
import { fetchPersonalVideoPage } from '../providers/telegram/personal.ts';
import { fetchPublicChannelPage } from '../providers/telegram/public.ts';
import {
  countTelegramItems,
  getTelegramItem,
  HISTORY_END,
  maxTelegramMessageId,
  type NewTelegramItem,
  type TelegramChannel,
  updateChannelCursor,
  upsertTelegramItems,
} from '../repo/telegram.ts';
import { localizeThumbs } from './item-thumbs.ts';
import type { TelegramItemRow } from '../types.ts';

/** Modos que têm histórico para ler pra trás e busca de texto (o bot só recebe o que for postado dali em diante). */
export const hasHistory = (mode: TelegramChannel['mode']): boolean => mode === 'personal' || mode === 'public';

export interface HistoryPage {
  items: NewTelegramItem[];
  /** Menor id de mensagem da página: de onde a próxima continua. */
  oldestId: string | null;
  exhausted: boolean;
}

/** A prévia pública não diz "acabou": sem post nenhum, ou já no post 1, não há mais nada antes. */
export const publicHistoryExhausted = (oldestId: string | null): boolean => oldestId === null || Number(oldestId) <= 1;

export const fetchHistoryPage = async (channel: Pick<TelegramChannel, 'mode' | 'handle'>, opts: { before?: string; query?: string } = {}): Promise<HistoryPage> => {
  if (channel.mode === 'personal') return fetchPersonalVideoPage(channel.handle, opts);
  const page = await fetchPublicChannelPage(channel.handle, opts);
  return { items: page.items, oldestId: page.oldestId, exhausted: publicHistoryExhausted(page.oldestId) };
};

/** Cursor depois de ler uma página: o fim do histórico se acabou ou se a página não andou pra trás (evita repetir sem fim). */
export const nextCursor = (page: Pick<HistoryPage, 'oldestId' | 'exhausted'>, before: string | null): string | null =>
  page.exhausted || page.oldestId === null || (before !== null && Number(page.oldestId) >= Number(before)) ? HISTORY_END : page.oldestId;

export type HistoryOutcome<T> = { ok: true; value: T } | { ok: false; status: 409; error: string };

/** Só as linhas desta página: miniaturas do canal inteiro não devem atrasar a resposta (o resto fica por conta de `ensureThumbs`). */
const pageRows = (saved: TelegramItemRow[], page: HistoryPage): TelegramItemRow[] => {
  const ids = new Set(page.items.map((i) => i.messageId));
  return saved.filter((row) => ids.has(row.message_id));
};

/** Um canal por vez: dois cliques seguidos não podem pedir a mesma página duas vezes ao Telegram. */
const busy = new Set<string>();

/** Teto de uma chamada ao Telegram: se travar, o canal volta a aceitar cliques em vez de dar 409 até reiniciar. */
export const historyLimits = { workMs: 90_000 };

const exclusive = async <T>(channelId: string, work: () => Promise<T>): Promise<HistoryOutcome<T>> => {
  if (busy.has(channelId)) return { ok: false, status: 409, error: 'esse canal já está carregando — espere terminar' };
  busy.add(channelId);
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('o Telegram demorou demais para responder')), historyLimits.workMs);
    });
    return { ok: true, value: await Promise.race([work(), timeout]) };
  } finally {
    clearTimeout(timer);
    busy.delete(channelId);
  }
};

export interface LoadMoreResult {
  added: number;
  total: number;
  exhausted: boolean;
  /**
   * Linhas desta página já com a miniatura local: o cliente que lê o canal inteiro junta só elas à lista que tem,
   * em vez de pedir o canal todo de novo a cada página (com milhares de vídeos isso seria quadrático).
   */
  rows: TelegramItemRow[];
}

/** Relê as linhas da página depois das miniaturas: `localizeThumbs` grava a URL local no banco, não no objeto em memória. */
const freshRows = (db: Database, channelId: string, page: HistoryPage): TelegramItemRow[] =>
  page.items.flatMap((i) => getTelegramItem(db, channelId, i.messageId) ?? []);

/** Lê a próxima página de vídeos mais antigos e avança o cursor. */
export const loadMoreHistory = (db: Database, channel: TelegramChannel): Promise<HistoryOutcome<LoadMoreResult>> =>
  exclusive(channel.id, async () => {
    const stored = countTelegramItems(db, channel.id);
    if (channel.cursor === HISTORY_END) return { added: 0, total: stored, exhausted: true, rows: [] };

    // Sem cursor (canal antigo) começa do topo: reler a página mais nova é inofensivo, partir do menor id guardado
    // pularia o meio quando uma busca já tiver guardado achados antigos.
    const before = channel.cursor && /^\d+$/.test(channel.cursor) ? channel.cursor : null;
    const page = await fetchHistoryPage(channel, before ? { before } : {});
    const saved = upsertTelegramItems(db, channel.id, page.items);
    await localizeThumbs(db, channel, pageRows(saved, page));
    const cursor = nextCursor(page, before);
    updateChannelCursor(db, channel.id, cursor);
    return { added: saved.length - stored, total: saved.length, exhausted: cursor === HISTORY_END, rows: freshRows(db, channel.id, page) };
  });

export interface SearchResult {
  found: number;
  added: number;
  total: number;
}

/**
 * Busca o texto no canal inteiro (no Telegram, não só no que já foi importado) e guarda os achados na lista.
 * Não mexe no cursor: a leitura do histórico continua de onde estava, e o achado antigo aparece no seu lugar pelo id.
 */
export const searchHistory = (db: Database, channel: TelegramChannel, query: string): Promise<HistoryOutcome<SearchResult>> =>
  exclusive(channel.id, async () => {
    const stored = countTelegramItems(db, channel.id);
    const page = await fetchHistoryPage(channel, { query });
    const saved = upsertTelegramItems(db, channel.id, page.items);
    await localizeThumbs(db, channel, pageRows(saved, page));
    return { found: page.items.length, added: saved.length - stored, total: saved.length };
  });

/** Teto de páginas por "Atualizar": acima disso a lacuna fica para a próxima atualização, sem segurar a requisição. */
export const REFRESH_MAX_PAGES = 10;
/** Pausa entre páginas da mesma atualização: o Telegram pune rajadas com FLOOD_WAIT. */
export const REFRESH_PAGE_DELAY_MS = 500;

const sleepMs = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Vídeos novos desde a última leitura: lê do topo e só continua pra trás enquanto a página não encosta no que já está
 * guardado. Com o histórico já no banco, uma visita depois só pede ao Telegram o que é mais novo (normalmente 1 página),
 * e mais de uma página nova entre duas atualizações não abre buraco no meio da lista. Canal vazio lê só o topo:
 * o histórico mais antigo é do cursor (`loadMoreHistory`).
 */
export const fetchNewerItems = async (
  db: Database,
  channel: Pick<TelegramChannel, 'id' | 'mode' | 'handle'>,
  opts: { sleep?: (ms: number) => Promise<void>; maxPages?: number } = {},
): Promise<NewTelegramItem[]> => {
  const sleep = opts.sleep ?? sleepMs;
  const maxPages = opts.maxPages ?? REFRESH_MAX_PAGES;
  const known = maxTelegramMessageId(db, channel.id);
  const found: NewTelegramItem[] = [];
  let before: string | undefined;
  for (let n = 0; n < maxPages; n++) {
    if (n > 0) await sleep(REFRESH_PAGE_DELAY_MS);
    const page = await fetchHistoryPage(channel, before ? { before } : {});
    found.push(...page.items);
    const reachedKnown = known === null || page.oldestId === null || Number(page.oldestId) <= known;
    if (reachedKnown || page.exhausted || (before !== undefined && Number(page.oldestId) >= Number(before))) break;
    before = page.oldestId ?? undefined;
  }
  return found;
};

