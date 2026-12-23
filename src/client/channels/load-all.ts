/**
 * Leitura do canal inteiro, página por página, até o começo do histórico. O servidor continua lendo uma página por
 * chamada (`load-more`, com o cursor salvo no banco); aqui fica só o laço: pausa entre páginas, espera pedida pelo
 * Telegram (FLOOD_WAIT/429), canal ocupado (409) e cancelamento ao sair da tela. Sem DOM: o hook só liga as pontas.
 */

/** Uma página como o servidor devolve: os vídeos dela e se o histórico acabou. */
export interface LoadedPage<T> {
  items: T[];
  added: number;
  total: number;
  exhausted: boolean;
}

/** O Telegram mandou esperar `seconds` antes da próxima página. */
export interface RetryLater {
  kind: 'retry-later';
  seconds: number;
}

/** O servidor ainda está lendo este canal para outra chamada (outra aba, a busca). */
export interface Busy {
  kind: 'busy';
}

/** Pausa entre páginas: a conta pessoal faz 1 a 2 chamadas MTProto por página; a prévia pública é HTML que o t.me limita mais cedo. */
export const PAGE_DELAY_MS = { personal: 400, public: 1000 } as const;
/** Espera do Telegram que o laço cumpre sozinho. Acima disso para e mostra quanto falta (pode passar de horas). */
export const MAX_AUTO_WAIT_SECONDS = 120;
/** Quantas vezes seguidas o laço espera um canal ocupado antes de desistir. */
export const MAX_BUSY_RETRIES = 5;
export const BUSY_DELAY_MS = 2000;

export type LoadAllOutcome =
  | { kind: 'done'; pages: number }
  | { kind: 'cancelled'; pages: number }
  | { kind: 'rate-limited'; pages: number; seconds: number }
  | { kind: 'error'; pages: number; message: string };

export interface LoadAllOptions<T> {
  /** Lê a próxima página. Falha com `RetryLater` ou `Busy` (ou um erro comum) via `classify`. */
  fetchPage: (signal: AbortSignal) => Promise<LoadedPage<T>>;
  /** Traduz o erro de `fetchPage` para o laço: espera, ocupado ou falha. */
  classify: (err: unknown) => RetryLater | Busy | null;
  onPage: (page: LoadedPage<T>) => void;
  /** Avisado antes de cada espera pedida pelo Telegram (para a tela dizer "continua em 12 s"). */
  onWait?: (seconds: number) => void;
  signal: AbortSignal;
  delayMs: number;
  /** Injetado nos testes: não dorme de verdade. Deve rejeitar (ou resolver) logo quando `signal` aborta. */
  sleep?: (ms: number, signal: AbortSignal) => Promise<void>;
  maxAutoWaitSeconds?: number;
}

/** `setTimeout` que acorda na hora se a tela sair: cancelar não espera a pausa terminar. */
export const abortableSleep = (ms: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal.addEventListener('abort', done, { once: true });
  });

const isAbort = (err: unknown): boolean => typeof err === 'object' && err !== null && (err as { name?: unknown }).name === 'AbortError';

/**
 * Lê páginas até o servidor dizer que acabou. Uma página por vez (nunca em paralelo), com `delayMs` entre elas.
 * Não há teto de páginas: quem para o laço é o fim do histórico, o cancelamento, uma espera longa demais do Telegram
 * ou um erro (a tela oferece "continuar" e o cursor do servidor recomeça de onde parou).
 */
export const loadAllPages = async <T>(opts: LoadAllOptions<T>): Promise<LoadAllOutcome> => {
  const sleep = opts.sleep ?? abortableSleep;
  const maxWait = opts.maxAutoWaitSeconds ?? MAX_AUTO_WAIT_SECONDS;
  let pages = 0;
  let busyRetries = 0;
  while (!opts.signal.aborted) {
    let page: LoadedPage<T>;
    try {
      page = await opts.fetchPage(opts.signal);
    } catch (err) {
      if (opts.signal.aborted || isAbort(err)) break;
      const reason = opts.classify(err);
      if (reason?.kind === 'retry-later') {
        if (reason.seconds > maxWait) return { kind: 'rate-limited', pages, seconds: reason.seconds };
        opts.onWait?.(reason.seconds);
        await sleep(reason.seconds * 1000, opts.signal);
        continue;
      }
      if (reason?.kind === 'busy' && busyRetries < MAX_BUSY_RETRIES) {
        busyRetries++;
        await sleep(BUSY_DELAY_MS, opts.signal);
        continue;
      }
      return { kind: 'error', pages, message: err instanceof Error ? err.message : 'não foi possível falar com o Telegram agora' };
    }
    busyRetries = 0;
    pages++;
    opts.onPage(page);
    if (page.exhausted) return { kind: 'done', pages };
    await sleep(opts.delayMs, opts.signal);
  }
  return { kind: 'cancelled', pages };
};

/**
 * Junta uma página mais antiga à lista que a tela já tem (do mais novo pro mais antigo). Vídeo repetido (achado por
 * busca antes, ou lido de novo) fica com a versão nova. Os objetos que já estavam são reaproveitados: as chaves de
 * ordenação guardadas por objeto continuam valendo e só os vídeos novos são calculados.
 */
export const mergeOlderItems = <T extends { messageId: string }>(current: readonly T[], incoming: readonly T[]): T[] => {
  if (incoming.length === 0) return current as T[];
  const fresh = new Map(incoming.map((i) => [i.messageId, i]));
  const kept = current.filter((i) => !fresh.has(i.messageId));
  return [...kept, ...fresh.values()].sort((a, b) => Number(b.messageId) - Number(a.messageId));
};
