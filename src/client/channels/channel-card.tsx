import type { TelegramItemDto } from '../api/index.ts';
import { Artwork, Card, Skeleton, Stack, Text } from '@juninmd/sonido';
import type { KeyboardEvent } from 'react';
import { Icon } from '../ui/icon.tsx';
import { formatDuration } from '../ui/time-format.ts';
import { itemDescription, itemTitle, videoFacts } from './telegram-items.ts';

interface VideoCardProps {
  item: TelegramItemDto;
  resumeAt: number | null;
  watched: boolean;
  /** Modo lista: a descrição por extenso aparece sob o título. */
  row: boolean;
  onPlay: () => void;
}

/** Card de vídeo do canal (grade e lista): miniatura + título, duração/retomada, nome do arquivo e data de upload. */
export function VideoCard({ item, resumeAt, watched, row, onPlay }: VideoCardProps) {
  const title = itemTitle(item);
  const description = itemDescription(item);
  const facts = videoFacts(item);
  const onKeyDown = (e: KeyboardEvent) => {
    // Um teclado segurado dispara vários keydown de espaço; um cartão acionável
    // deve se comportar como um botão e abrir apenas uma vez por pressionamento.
    if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      onPlay();
    }
  };
  return (
    <Card
      interactive
      padding="sm"
      tabIndex={0}
      role="button"
      aria-label={`Reproduzir: ${title}${resumeAt !== null ? ` (continuar de ${formatDuration(resumeAt)})` : ''}`}
      onClick={onPlay}
      onKeyDown={onKeyDown}
    >
      <Artwork title={title} src={item.thumbnailUrl ?? undefined} ratio="wide" />
      <Text weight="strong">{title}</Text>
      {(item.durationSeconds || resumeAt !== null || watched) && (
        <Stack direction="row" gap="sm" wrap>
          {item.durationSeconds ? <Text size="xs" tone="dim">{formatDuration(item.durationSeconds)}</Text> : null}
          {resumeAt !== null && <Text size="xs" tone="accent">Continuar de {formatDuration(resumeAt)}</Text>}
          {watched && <Text size="xs" tone="success">Assistido</Text>}
        </Stack>
      )}
      {row && description && <Text size="xs" tone="dim">{description}</Text>}
      {facts.length > 0 && (
        <Stack as="ul" gap="xs">
          {facts.map((f) =>
            f.kind === 'file' ? (
              <Stack as="li" key="file" direction="row" align="center" gap="sm" wrap title={f.label}>
                <Icon name="film" size="sm" />
                <span className="sn-visually-hidden">Arquivo: </span>
                <Text size="xs" tone="faint" truncate>{f.label}</Text>
              </Stack>
            ) : (
              <Stack as="li" key="posted" direction="row" align="center" gap="sm" wrap>
                <Icon name="calendar" size="sm" />
                <span className="sn-visually-hidden">Enviado em: </span>
                <Text size="xs" tone="faint">
                  <time dateTime={f.iso}>{f.label}</time>
                </Text>
              </Stack>
            ),
          )}
        </Stack>
      )}
    </Card>
  );
}

/** Esqueleto do canal enquanto carrega. */
export function ChannelSkeleton() {
  return <Skeleton label="Carregando vídeos" rows={8} media />;
}
