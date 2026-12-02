import type { TelegramItemDto } from '../api/index.ts';
import { Artwork, Card, Skeleton, Stack } from '@juninmd/sonido';
import type { KeyboardEvent } from 'react';
import { Icon } from '../ui/icon.tsx';
import { formatDuration } from '../ui/time-format.ts';
import { itemDescription, itemTitle, videoFacts } from './telegram-items.ts';

interface VideoCardProps {
  item: TelegramItemDto;
  resumeAt: number | null;
  watched: boolean;
  /** Modo lista: miniatura à esquerda e descrição por extenso. */
  row: boolean;
  onPlay: () => void;
}

/** Card de vídeo do canal (grade e lista): miniatura com selos + título, descrição, nome do arquivo e data de upload. */
export function VideoCard({ item, resumeAt, watched, row, onPlay }: VideoCardProps) {
  const title = itemTitle(item);
  const description = itemDescription(item);
  const facts = videoFacts(item);
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onPlay();
    }
  };
  // Duração, retomada e assistido como texto sob o título: a miniatura fica limpa.
  const state = (
    <p className="inline-facts tg-card-state">
      {item.durationSeconds ? <span>{formatDuration(item.durationSeconds)}</span> : null}
      {resumeAt !== null && <span className="is-resume">Continuar de {formatDuration(resumeAt)}</span>}
      {watched && <span className="is-done">Assistido</span>}
    </p>
  );
  return (
    <Card
      className={`tg-card${row ? ' tg-card--row' : ''}`}
      interactive
      padding="none"
      tabIndex={0}
      role="button"
      aria-label={`Reproduzir: ${title}${resumeAt !== null ? ` (continuar de ${formatDuration(resumeAt)})` : ''}`}
      onClick={onPlay}
      onKeyDown={onKeyDown}
    >
      <Artwork title={title} src={item.thumbnailUrl ?? undefined} ratio="wide" />
      <Stack gap="sm" className="tg-card-meta">
        <div className="tg-card-title">{title}</div>
        {(item.durationSeconds || resumeAt !== null || watched) && state}
        {description && <p className="tg-card-desc">{description}</p>}
        {facts.length > 0 && (
          <Stack as="dl" gap="xs" className="tg-facts">
            {facts.map((f) =>
              f.kind === 'file' ? (
                <Stack key="file" as="div" direction="row" align="center" gap="sm" wrap={false} className="tg-fact tg-file" title={f.label}>
                  <Icon name="film" size="sm" />
                  <dt className="sr-only">Arquivo</dt>
                  <dd>{f.label}</dd>
                </Stack>
              ) : (
                <Stack key="posted" as="div" direction="row" align="center" gap="sm" wrap={false} className="tg-fact">
                  <Icon name="calendar" size="sm" />
                  <dt className="sr-only">Enviado em</dt>
                  <dd>
                    <time dateTime={f.iso}>{f.label}</time>
                  </dd>
                </Stack>
              ),
            )}
          </Stack>
        )}
      </Stack>
    </Card>
  );
}

/** Esqueleto do canal enquanto carrega. */
export function ChannelSkeleton() {
  return <Skeleton className="tg-skel" label="Carregando vídeos" rows={8} media />;
}
