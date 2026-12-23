import { startTransition, useCallback, useEffect, useRef, useState } from 'react';
import { loadMoreTelegramHistory, type TelegramItemDto, TelegramChannelBusyError, TelegramRetryLaterError } from '../api/index.ts';
import { type LoadedPage, loadAllPages, PAGE_DELAY_MS } from './load-all.ts';
import type { LoadAllStatus } from './video-count.ts';

/** Junta as páginas que chegam e desenha no máximo uma vez nesse intervalo: reordenar milhares de vídeos a cada página travaria a tela. */
export const FLUSH_EVERY_MS = 700;

interface Target {
  titleId: string;
  mode: string;
  canLoadMore: boolean;
}

/**
 * Lê o canal inteiro sozinho ao abrir a tela (só modos com histórico e enquanto houver o que ler). Cada página é
 * guardada no banco pelo servidor, então sair no meio não perde nada: a próxima visita continua do cursor, e um canal
 * já completo não pede nada ao Telegram. `apply` recebe os vídeos novos em lotes e o aviso de fim.
 */
export interface LoadAllControls {
  status: LoadAllStatus;
  /** Começa (ou continua, do cursor do servidor) a leitura do canal inteiro. */
  start: () => void;
  pause: () => void;
}

export function useLoadAll(target: Target | null, apply: (items: TelegramItemDto[], exhausted: boolean) => void): LoadAllControls {
  const [status, setStatus] = useState<LoadAllStatus>({ kind: 'idle' });
  const controller = useRef<AbortController | null>(null);
  const applyRef = useRef(apply);
  applyRef.current = apply;
  // Já começou sozinho neste canal nesta visita: pausar não religa no próximo redesenho.
  const autoStarted = useRef<string | null>(null);

  const titleId = target?.titleId ?? null;
  const mode = target?.mode ?? null;
  const canLoadMore = target?.canLoadMore === true;
  const remote = mode === 'personal' || mode === 'public';

  const start = useCallback(() => {
    if (!titleId || !remote) return;
    controller.current?.abort();
    const ctrl = new AbortController();
    controller.current = ctrl;
    setStatus({ kind: 'loading' });

    let buffer: TelegramItemDto[] = [];
    let lastFlush = 0;
    const flush = (exhausted: boolean) => {
      if (ctrl.signal.aborted && !exhausted) return;
      const items = buffer;
      buffer = [];
      lastFlush = Date.now();
      startTransition(() => applyRef.current(items, exhausted));
    };

    loadAllPages<TelegramItemDto>({
      signal: ctrl.signal,
      delayMs: mode === 'public' ? PAGE_DELAY_MS.public : PAGE_DELAY_MS.personal,
      fetchPage: async (signal): Promise<LoadedPage<TelegramItemDto>> => {
        const res = await loadMoreTelegramHistory(titleId, signal);
        return { items: res.items, added: res.added, total: res.total, exhausted: res.exhausted };
      },
      classify: (err) =>
        err instanceof TelegramRetryLaterError ? { kind: 'retry-later', seconds: err.seconds } : err instanceof TelegramChannelBusyError ? { kind: 'busy' } : null,
      onPage: (page) => {
        buffer.push(...page.items);
        setStatus({ kind: 'loading' });
        if (page.exhausted || Date.now() - lastFlush >= FLUSH_EVERY_MS) flush(page.exhausted);
      },
      onWait: (seconds) => {
        if (buffer.length) flush(false);
        setStatus({ kind: 'waiting', seconds });
      },
    }).then((outcome) => {
      if (controller.current !== ctrl) return;
      controller.current = null;
      if (buffer.length && outcome.kind !== 'done') startTransition(() => applyRef.current(buffer, false));
      if (outcome.kind === 'done') setStatus({ kind: 'idle' });
      else if (outcome.kind === 'cancelled') setStatus({ kind: 'paused' });
      else if (outcome.kind === 'rate-limited') setStatus({ kind: 'rate-limited', seconds: outcome.seconds });
      else setStatus({ kind: 'error', message: outcome.message });
    });
  }, [titleId, mode, remote]);

  const pause = useCallback(() => controller.current?.abort(), []);

  useEffect(() => {
    if (!titleId || !remote || !canLoadMore || autoStarted.current === titleId) return;
    autoStarted.current = titleId;
    start();
  }, [titleId, remote, canLoadMore, start]);

  // Sair da tela (ou trocar de canal) cancela a leitura: nada de pedir páginas ao Telegram para uma tela fechada.
  useEffect(
    () => () => {
      controller.current?.abort();
      controller.current = null;
    },
    [titleId],
  );

  return { status, start, pause };
}
