import { Alert, Badge, Button, Skeleton, Stack, Text } from '@juninmd/sonido';
import { StreamCard } from './stream-card.tsx';
import type { AddonStreamGroup as Group, AddonStreamItem as Stream } from './stream-lookup.ts';
import { atAddonCap, previewStreams, STREAM_PREVIEW } from './stream-preview.ts';

export interface StreamGroupProps {
  group: Group;
  /** Lista longa aberta pelo usuário ("mostrar todos"). */
  expanded: boolean;
  onToggle: () => void;
  onPlay: (stream: Stream) => void;
  /** `index` do stream tocando agora neste addon; `null` = nenhum. */
  playingIndex: number | null;
}

/** Cartões lado a lado: quantas colunas cabem depende da largura do contêiner, do celular ao desktop. */
const STREAM_GRID = 'grid list-none gap-3 p-0 m-0 [grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr))]';

function GroupBody({ group, expanded, onToggle, onPlay, playingIndex }: StreamGroupProps) {
  if (group.error) return <Alert tone="danger">erro: {group.error}</Alert>;
  if (group.streams.length === 0) return <Text as="p" tone="dim">Nenhum stream para este título.</Text>;

  const preview = previewStreams(group.streams, expanded);
  // Um botão só (troca o rótulo): o foco fica nele ao abrir e fechar a lista longa.
  const toggle = preview.hidden > 0 ? `mostrar todos (${preview.total})` : expanded && preview.total > STREAM_PREVIEW ? 'mostrar menos' : null;
  return (
    <>
      <ul className={STREAM_GRID}>
        {preview.visible.map((s) => (
          <StreamCard key={s.index} stream={s} playing={s.index === playingIndex} onPlay={() => onPlay(s)} />
        ))}
      </ul>
      {toggle && (
        <Button variant="ghost" size="sm" aria-expanded={expanded} onClick={onToggle}>
          {toggle}
        </Button>
      )}
      {/* Teto do addon: a lista "acaba" em 500 porque o addon para ali, não porque o catálogo acabou. */}
      {atAddonCap(preview.total) && <Text as="p" tone="dim">O addon devolveu o limite dele de streams; refine a configuração do addon para ver menos.</Text>}
    </>
  );
}

/** Streams de um addon; quando o id veio do catálogo do addon, o cabeçalho diz de onde saiu o match. */
export function StreamGroup(props: StreamGroupProps) {
  const { group } = props;
  return (
    <Stack gap="sm">
      <Stack direction="row" align="center" gap="sm" wrap>
        <Text as="h4" weight="strong">
          {group.name} <small>{group.host}</small>
          {group.matchedTitle && <small>· via catálogo: {group.matchedTitle}</small>}
        </Text>
        {group.streams.length > 0 && <Badge tone="neutral">{group.streams.length}</Badge>}
      </Stack>
      <GroupBody {...props} />
    </Stack>
  );
}

/** Addon que ainda não respondeu: o nome já aparece e o corpo é um esqueleto. */
export function StreamGroupSkeleton({ name }: { name: string }) {
  return (
    <Stack gap="sm">
      <Text as="h4" weight="strong">
        {name}
      </Text>
      <Skeleton rows={2} label={`Consultando ${name}…`} />
    </Stack>
  );
}
