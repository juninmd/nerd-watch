import { Button, Text } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { listLibrary } from '../api/index.ts';
import { navigate } from '../app/router.ts';
import { useAbortable } from '../app/use-abortable.ts';
import { readRecent } from './search-history.ts';
import { searchHints } from './search-hints.ts';

/**
 * Busca sem resultado: oferece nomes parecidos que a pessoa já conhece (títulos da biblioteca e buscas recentes).
 * Um clique refaz a busca com o nome certo. Sem nada parecido, não desenha nada.
 */
export function DidYouMean({ query }: { query: string }) {
  const [hints, setHints] = useState<string[]>([]);
  const { signal } = useAbortable(query);
  useEffect(() => {
    setHints([]);
    const recent = readRecent();
    // Canais do Telegram também moram na biblioteca, mas não são o que a busca do catálogo acha.
    listLibrary(undefined, signal)
      .then((r) => r.items.filter((it) => it.title.source !== 'telegram').map((it) => it.title.title))
      .catch(() => [] as string[])
      .then((titles) => !signal.aborted && setHints(searchHints(query, [...titles, ...recent])));
  }, [query, signal]);
  if (hints.length === 0) return null;
  return (
    <nav aria-label="Você quis dizer" className="flex flex-wrap items-center justify-center gap-[var(--sn-space-2)]">
      <Text as="span" tone="dim" size="sm">
        Você quis dizer:
      </Text>
      {hints.map((h) => (
        <Button key={h} variant="secondary" size="sm" onClick={() => navigate(`/search?q=${encodeURIComponent(h)}`)}>
          {h}
        </Button>
      ))}
    </nav>
  );
}
