import { Button, type Column, DataTable, Grid } from '@juninmd/sonido';
import { memo } from 'react';
import type { LibraryItemDto } from '../api/index.ts';
import { navigate } from '../app/router.ts';
import { PosterCard } from '../ui/poster-card.tsx';
import { scoreLabel, STATUS_LABEL } from '../ui/poster-badges.ts';
import { libraryItemPath } from '../ui/title-link.ts';

const LAYOUT_KEY = 'nw.library.layout';
export type Layout = 'grid' | 'list';

export const loadLayout = (): Layout => {
  try {
    return localStorage.getItem(LAYOUT_KEY) === 'list' ? 'list' : 'grid';
  } catch {
    return 'grid';
  }
};

export const saveLayout = (layout: Layout): void => {
  try {
    localStorage.setItem(LAYOUT_KEY, layout);
  } catch {
    // preferência só de conveniência
  }
};

const metaFor = (item: LibraryItemDto): string | undefined =>
  item.currentSeason && item.title.mediaType === 'tv'
    ? `T${item.currentSeason} · Ep ${item.currentEpisode}`
    : (item.title.releaseDate?.slice(0, 4) ?? undefined);

/** Modo lista: a mesma informação da grade em colunas; o título é o link de teclado, a linha só marca a seleção. */
const LIST_COLUMNS: Column<LibraryItemDto>[] = [
  {
    key: 'title',
    label: 'Título',
    sort: (item) => item.title.title.toLocaleLowerCase('pt-BR'),
    render: (item) => (
      <>
        <Button variant="link" onClick={() => navigate(libraryItemPath(item))}>
          {item.title.title}
        </Button>{' '}
        {metaFor(item)}
      </>
    ),
  },
  { key: 'status', label: 'Status', sort: (item) => STATUS_LABEL[item.watchStatus], render: (item) => STATUS_LABEL[item.watchStatus] },
  { key: 'score', label: 'Nota', align: 'end', sort: (item) => item.title.voteAverage ?? -1, render: (item) => scoreLabel(item.title.voteAverage) ?? '–' },
];

/** Memo: marcar um card não redesenha a grade inteira (biblioteca grande custava caro a cada clique). */
const LibraryCard = memo(function LibraryCard({
  item,
  selecting,
  selected,
  onToggle,
}: {
  item: LibraryItemDto;
  selecting: boolean;
  selected: boolean;
  onToggle: (id: string) => void;
}) {
  return (
    <PosterCard
      title={item.title.title}
      posterUrl={item.title.posterUrl}
      meta={metaFor(item)}
      status={item.watchStatus}
      score={item.title.voteAverage}
      selection={selecting ? { selected, onToggle: () => onToggle(item.titleId) } : undefined}
      onClick={() => navigate(libraryItemPath(item))}
    />
  );
});

export interface LibraryGridProps {
  items: LibraryItemDto[];
  layout: Layout;
  selecting: boolean;
  picked: ReadonlySet<string>;
  /** Estável (useCallback): é o que deixa o memo dos cards funcionar. */
  onToggle: (id: string) => void;
  onPickedChange: (ids: Set<string>) => void;
}

export function LibraryGrid({ items, layout, selecting, picked, onToggle, onPickedChange }: LibraryGridProps) {
  if (layout === 'list') {
    return (
      <DataTable
        label="Títulos da biblioteca"
        columns={LIST_COLUMNS}
        rows={items}
        rowKey={(item) => item.titleId}
        rowName={(item) => item.title.title}
        selected={selecting ? picked : undefined}
        onSelectedChange={selecting ? onPickedChange : undefined}
      />
    );
  }
  return (
    <Grid min="9rem" gap="md" className="nw-library-grid">
      {items.map((item) => (
        <LibraryCard
          key={item.titleId}
          item={item}
          selecting={selecting}
          selected={picked.has(item.titleId)}
          onToggle={onToggle}
        />
      ))}
    </Grid>
  );
}
