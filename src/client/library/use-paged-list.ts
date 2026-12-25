import { useEffect, useState } from 'react';
import { showToast } from '../app/state.ts';
import { useAlive } from './use-alive.ts';

export interface PageResult<T> {
  items: T[];
  total: number;
}

export type PagedState<T> = PageResult<T> | 'loading' | 'error';

/** Junta a página nova à lista. Offset 0 (ou estado sem lista ainda) recomeça do zero: é o que o recarregar pede. */
export function mergePage<T>(prev: PagedState<T>, page: PageResult<T>, offset: number): PagedState<T> {
  const items = offset === 0 || typeof prev === 'string' ? page.items : [...prev.items, ...page.items];
  return { items, total: page.total };
}

/** Há itens no servidor que ainda não estão na tela (o botão "Carregar mais" aparece só nesse caso). */
export const hasMore = <T>(state: PagedState<T>): boolean => typeof state === 'object' && state.items.length < state.total;

/**
 * Lista paginada por "carregar mais". `fetchPage` recebe o offset; erro na primeira página vira `'error'`,
 * erro depois dela só avisa com `moreError`, sem apagar o que já está na tela.
 */
export function usePagedList<T>(fetchPage: (offset: number) => Promise<PageResult<T>>, moreError: string) {
  const [state, setState] = useState<PagedState<T>>('loading');
  const [more, setMore] = useState(false);
  const alive = useAlive();

  const load = (offset: number) => {
    if (offset > 0) setMore(true);
    fetchPage(offset)
      .then((page) => {
        if (alive.current) setState((prev) => mergePage(prev, page, offset));
      })
      .catch(() => {
        if (!alive.current) return;
        if (offset === 0) setState('error');
        else showToast(moreError);
      })
      .finally(() => {
        if (alive.current) setMore(false);
      });
  };

  useEffect(() => load(0), []);

  return {
    state,
    more,
    loadMore: () => {
      if (typeof state === 'object') load(state.items.length);
    },
    retry: () => {
      setState('loading');
      load(0);
    },
  };
}
