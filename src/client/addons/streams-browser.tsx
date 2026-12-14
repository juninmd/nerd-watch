import { Alert, Button, Skeleton, Spinner, Stack, Text } from '@juninmd/sonido';
import { type ComponentProps, type ReactNode, useState } from 'react';
import { navigate } from '../app/router.ts';
import { DEFAULT_STREAM_FILTER, filterTitleStreams, type StreamFilter } from './stream-filter.ts';
import { StreamToolbar } from './stream-toolbar.tsx';
import { StreamsPanel } from './title-streams-panel.tsx';
import type { ProgressiveStreams } from './use-progressive-streams.ts';

type PanelProps = Omit<ComponentProps<typeof StreamsPanel>, 'dto' | 'pending'>;

export interface StreamsBrowserProps extends PanelProps {
  load: ProgressiveStreams;
  /** Nenhum addon de streams: o chamador decide (esconder o card, oferecer instalar). */
  none?: ReactNode;
}

/** Progresso da consulta: quantos addons já responderam e quais vieram sem nada (sem poluir a lista). */
function LoadStatus({ load }: { load: Extract<ProgressiveStreams, { status: 'ready' }> }) {
  const { addons } = load.collected;
  const answered = addons.filter((a) => a.status !== 'pending').length;
  const quiet = addons.filter((a) => a.status === 'error' || (a.status === 'done' && a.count === 0));
  return (
    <Stack gap="xs" role="status" aria-live="polite">
      {!load.done && (
        <Stack direction="row" align="center" gap="sm">
          <Spinner size={14} />
          <Text tone="dim" size="sm">
            Consultando addons… {answered} de {addons.length}
          </Text>
        </Stack>
      )}
      {load.done && quiet.length > 0 && (
        <Text tone="faint" size="xs">
          Sem links: {quiet.map((a) => a.name).join(', ')}
        </Text>
      )}
    </Stack>
  );
}

/** Toolbar + carga progressiva + grade de streams. O filtro mora aqui; trocar remonta o painel (encerra o player). */
export function StreamsBrowser({ load, none, ...panel }: StreamsBrowserProps) {
  const [filter, setFilter] = useState<StreamFilter>({ ...DEFAULT_STREAM_FILTER });
  if (load.status === 'error') return <Alert tone="warning">Não foi possível consultar os addons agora.</Alert>;
  if (load.status === 'loading' && !load.collected) return <StreamsSkeleton />;
  const { collected } = load;
  if (!collected || (collected.addons.length === 0 && collected.dto.addons.length === 0))
    return <>{none ?? <NoAddons />}</>;
  const ready = load.status === 'ready' ? load : null;
  const filtered = filterTitleStreams(collected.dto, filter);
  // Grupo vazio sem erro só ocupa espaço: o resumo acima já diz quem não trouxe nada.
  const dto = { ...filtered, addons: filtered.addons.filter((g) => g.streams.length > 0 || g.error !== null) };
  const pending = collected.addons.filter((a) => a.status === 'pending');
  return (
    <Stack gap="md" aria-busy={!ready?.done || undefined}>
      <StreamToolbar dto={collected.dto} filter={filter} onChange={setFilter} />
      {ready && <LoadStatus load={ready} />}
      {ready?.done && dto.addons.length === 0 && (
        <Text as="p" tone="dim">
          {collected.dto.addons.some((g) => g.streams.length > 0) ? 'Nenhum link com esses filtros.' : 'Nenhum addon trouxe links para este título.'}
        </Text>
      )}
      <StreamsPanel key={JSON.stringify(filter)} dto={dto} pending={pending} keepOnUpdate {...panel} />
    </Stack>
  );
}

function NoAddons() {
  return (
    <Text as="p" tone="dim" size="sm">
      Instale um addon de streams em{' '}
      <Button variant="link" size="sm" onClick={() => navigate('/addons')}>
        Addons
      </Button>{' '}
      para ver links aqui.
    </Text>
  );
}

function StreamsSkeleton() {
  return <Skeleton rows={4} label="Consultando os addons…" />;
}
