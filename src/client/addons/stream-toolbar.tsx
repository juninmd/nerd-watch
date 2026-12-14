import { Select, Stack, SubTabs } from '@juninmd/sonido';
import {
  countStreamKinds,
  type StreamFilter,
  type StreamKind,
} from './stream-filter.ts';
import type { TitleStreamsDto } from '../api/stremio.ts';

const KIND_LABEL: Record<Exclude<StreamKind, 'all'>, string> = { p2p: 'P2P', direct: 'Direto', external: 'Externo' };
const QUALITY = [
  { value: '0', label: 'Qualquer qualidade' },
  { value: '720', label: '720p ou mais' },
  { value: '1080', label: '1080p ou mais' },
  { value: '2160', label: '4K' },
];
const SORTS = [
  { value: 'addon', label: 'Ordem do addon' },
  { value: 'seeds', label: 'Mais seeds' },
  { value: 'quality', label: 'Melhor qualidade' },
];

/** Tipo de link, qualidade mínima e ordem; some enquanto nenhum link chegou. */
export function StreamToolbar({ dto, filter, onChange }: { dto: TitleStreamsDto; filter: StreamFilter; onChange: (f: StreamFilter) => void }) {
  const counts = countStreamKinds(dto);
  if (counts.all === 0) return null;
  const kinds = (Object.keys(KIND_LABEL) as Array<Exclude<StreamKind, 'all'>>).filter((k) => counts[k] > 0);
  return (
    <Stack direction="row" gap="md" wrap align="end">
      <SubTabs<StreamKind>
        label="Tipo de link"
        items={[{ key: 'all', label: 'Todos', badge: counts.all }, ...kinds.map((k) => ({ key: k, label: KIND_LABEL[k], badge: counts[k] }))]}
        value={filter.kind}
        onChange={(k) => onChange({ ...filter, kind: k })}
      />
      <Select label="Qualidade mínima" options={QUALITY} value={String(filter.minHeight)} onChange={(v) => onChange({ ...filter, minHeight: Number(v) })} />
      <Select label="Ordenar links" options={SORTS} value={filter.sort} onChange={(v) => onChange({ ...filter, sort: v as StreamFilter['sort'] })} />
    </Stack>
  );
}
