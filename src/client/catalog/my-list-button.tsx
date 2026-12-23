import { Button, Popover, Stack } from '@juninmd/sonido';
import type { WatchStatus } from '../../server/types.ts';
import { parseStoredTags } from '../../shared/tags.ts';
import type { LibraryEntryDto } from '../api/index.ts';
import { RefreshMetadata } from '../library/refresh-metadata.tsx';
import { RelinkButton } from '../library/relink-dialog.tsx';
import { StatusActions } from '../library/status-actions.tsx';
import { AddToList } from '../lists/add-to-list.tsx';
import { Icon } from '../ui/icon.tsx';
import { STATUS_LABEL } from '../ui/poster-badges.ts';

export interface MyListEntry {
  id: string;
  watchStatus: WatchStatus;
  rating: number | null;
  rewatchCount: number;
  tags: string[];
}

/** A entrada da biblioteca como as fichas a recebem (linha crua do banco). */
export const myListEntry = (row: LibraryEntryDto | null): MyListEntry | null =>
  row && {
    id: row.id,
    watchStatus: row.watch_status,
    rating: row.rating,
    rewatchCount: row.rewatch_count,
    tags: parseStoredTags(row.tags ?? null),
  };

export interface MyListButtonProps {
  titleId: string;
  entry: MyListEntry | null;
  onChange: () => void;
  /** Troca de vínculo ("Vínculo errado?"); ausente em títulos que não vêm de catálogo. */
  relink?: { source: string; sourceId: string; title: string };
  /** Só a TMDB tem o que rebuscar. */
  refreshable?: boolean;
}

/** Tudo que é "meu" no título em um botão só: status, nota, tags, listas e histórico. */
export function MyListButton({ titleId, entry, onChange, relink, refreshable }: MyListButtonProps) {
  return (
    <Popover
      label="Sua lista"
      trigger={(props) => (
        <Button variant="secondary" size="lg" iconStart={<Icon name={entry ? 'check' : 'plus'} size="sm" />} {...props}>
          {entry ? STATUS_LABEL[entry.watchStatus] : 'Minha lista'}
        </Button>
      )}
    >
      <div className="title-manage">
        <StatusActions
          titleId={titleId}
          entryId={entry?.id ?? null}
          watchStatus={entry?.watchStatus ?? null}
          rating={entry?.rating ?? null}
          rewatchCount={entry?.rewatchCount ?? 0}
          tags={entry?.tags}
          onChange={onChange}
        />
        <Stack gap="xs" align="start">
          <AddToList titleId={titleId} />
          {entry && relink && (
            <RelinkButton titleId={titleId} current={{ source: relink.source, sourceId: relink.sourceId }} initialQuery={relink.title} />
          )}
          {refreshable && <RefreshMetadata titleId={titleId} onDone={onChange} />}
        </Stack>
      </div>
    </Popover>
  );
}
