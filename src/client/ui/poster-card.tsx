/** Cartão de título sobre o PosterCard do Sonido. A seleção usa a caixa de marcação nativa do Sonido. */
import { PosterCard as SonidoPosterCard, Text } from '@juninmd/sonido';
import type { ReactNode } from 'react';
import type { WatchStatus } from '../../server/types.ts';
import { type PosterFlag, posterFacts } from './poster-badges.ts';

export { STATUS_LABEL } from './poster-badges.ts';

export interface PosterCardProps {
  title: string;
  posterUrl: string | null;
  meta?: string;
  status?: WatchStatus;
  isPublicDomain?: boolean;
  /** Nota 0–10 do catálogo, na linha de fatos. */
  score?: number | null;
  /** Episódios novos: destacados antes dos fatos. */
  flag?: PosterFlag | null;
  /** Posição no Top 10: selo sobre a arte. */
  rank?: number;
  /** Progresso de reprodução (0–1), desenhado sobre a base da arte. */
  progress?: number;
  progressLabel?: string;
  /** Classe de layout específica da tela que hospeda o cartão. */
  className?: string;
  ratio?: 'poster' | 'wide';
  actions?: ReactNode;
  /** Modo seleção: o clique alterna a marca em vez de abrir o item. */
  selection?: { selected: boolean; onToggle: () => void };
  onClick: () => void;
}

export function PosterCard({
  title,
  posterUrl,
  meta,
  status,
  isPublicDomain,
  score,
  flag,
  rank,
  progress,
  progressLabel,
  className,
  ratio = 'poster',
  actions,
  selection,
  onClick,
}: PosterCardProps) {
  const facts = posterFacts({ meta, status, isPublicDomain, score });
  const line = flag ? (
    <>
      <Text as="span" tone="accent" weight="strong">
        {flag.label}
      </Text>
      {facts && ` · ${facts}`}
    </>
  ) : (
    facts || undefined
  );
  const card = {
    className: className ? `poster-card ${className}` : 'poster-card',
    title,
    src: posterUrl ?? undefined,
    ratio,
    meta: line,
    watched: status === 'watched',
    badge: rank !== undefined ? `#${rank}` : undefined,
    progress,
    progressLabel: progressLabel ?? (progress !== undefined ? `${Math.round(progress * 100)}% assistido` : undefined),
    watchedLabel: status === 'watched' ? 'Já assistido' : undefined,
    actions,
  };

  if (selection) {
    return <SonidoPosterCard {...card} selectable selected={selection.selected} onSelectedChange={selection.onToggle} />;
  }
  return <SonidoPosterCard {...card} onOpen={onClick} />;
}
