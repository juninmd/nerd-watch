import { Alert, Button, Stack, Text } from '@juninmd/sonido';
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

function GroupBody({ group, expanded, onToggle, onPlay, playingIndex }: StreamGroupProps) {
  if (group.error) return <Alert tone="danger">erro: {group.error}</Alert>;
  if (group.streams.length === 0) return <Text as="p" tone="dim">Nenhum stream para este título.</Text>;

  const preview = previewStreams(group.streams, expanded);
  // Um botão só (troca o rótulo): o foco fica nele ao abrir e fechar a lista longa.
  const toggle = preview.hidden > 0 ? `mostrar todos (${preview.total})` : expanded && preview.total > STREAM_PREVIEW ? 'mostrar menos' : null;
  return (
    <>
      <Stack as="ul" gap="md">
        {preview.visible.map((s) => (
          <StreamCard key={s.index} stream={s} playing={s.index === playingIndex} onPlay={() => onPlay(s)} />
        ))}
      </Stack>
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
      <Text as="h4" weight="strong">
        {group.name} <small>{group.host}</small>
        {group.matchedTitle && <small>· via catálogo: {group.matchedTitle}</small>}
      </Text>
      <GroupBody {...props} />
    </Stack>
  );
}
