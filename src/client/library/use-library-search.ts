import { useEffect, useState } from 'react';
import { searchLibraryTitles } from '../api/library.ts';
import { useAbortable } from '../app/use-abortable.ts';

const DEBOUNCE_MS = 200;

/**
 * Pede ao servidor os títulos que batem com a busca da biblioteca (gênero, sinopse, ano, sem acento).
 * Devolve `null` enquanto não há resposta: a tela segue com o filtro por nome, sem piscar vazio.
 */
export function useLibrarySearch(query: string): ReadonlySet<string> | null {
  const q = query.trim();
  const { signal } = useAbortable(q);
  const [ids, setIds] = useState<ReadonlySet<string> | null>(null);
  useEffect(() => {
    setIds(null);
    if (!q) return;
    const t = setTimeout(() => {
      searchLibraryTitles(q, signal)
        .then((res) => !signal.aborted && setIds(new Set(res.titleIds)))
        .catch(() => undefined);
    }, DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [q, signal]);
  return ids;
}
