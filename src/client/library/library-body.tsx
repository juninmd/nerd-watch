import { Button, EmptyState, Skeleton } from '@juninmd/sonido';
import type { LibraryItemDto } from '../api/index.ts';
import { Icon } from '../ui/icon.tsx';
import { RetryState } from '../ui/retry-state.tsx';
import { type Layout, LibraryGrid } from './library-grid.tsx';

export interface LibraryBodyProps {
  items: LibraryItemDto[] | 'loading' | 'error';
  shown: LibraryItemDto[];
  layout: Layout;
  selecting: boolean;
  picked: ReadonlySet<string>;
  onToggle: (id: string) => void;
  onPickedChange: (ids: Set<string>) => void;
  onRetry: () => void;
  onClearFilters: () => void;
}

/** Conteúdo da biblioteca: carregando, erro, vazio (sem títulos ou sem resultado no filtro) ou a grade. */
export function LibraryBody({
  items,
  shown,
  layout,
  selecting,
  picked,
  onToggle,
  onPickedChange,
  onRetry,
  onClearFilters,
}: LibraryBodyProps) {
  if (items === 'loading') return <Skeleton label="Carregando biblioteca…" rows={6} media />;
  if (items === 'error') return <RetryState title="Não foi possível carregar sua biblioteca" onRetry={onRetry} />;
  if (shown.length === 0) {
    return items.length === 0 ? (
      <EmptyState
        icon={<Icon name="inbox" />}
        title="Sua biblioteca está vazia"
        description={
          <>
            <a href="#/search">busque algo</a> para adicionar
          </>
        }
      />
    ) : (
      <EmptyState
        icon={<Icon name="inbox" />}
        title="Nada neste filtro"
        action={
          <Button variant="ghost" size="sm" onClick={onClearFilters}>
            Limpar filtros
          </Button>
        }
      />
    );
  }
  return (
    <LibraryGrid
      items={shown}
      layout={layout}
      selecting={selecting}
      picked={picked}
      onToggle={onToggle}
      onPickedChange={onPickedChange}
    />
  );
}
