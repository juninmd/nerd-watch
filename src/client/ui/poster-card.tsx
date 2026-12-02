/** Cartão de título sobre o PosterCard do Sonido. Modo seleção: a caixa de marcação nativa envolve o cartão. */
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

  // Em modo seleção o cartão é um rótulo de caixa de marcação; fora dele, um botão que abre o título.
  if (selection) {
    return (
      <label className="relative">
        {/* Marca nativa no canto da arte, com alvo de 24 px. */}
        <input
          type="checkbox"
          className="absolute top-[var(--sn-space-2)] right-[var(--sn-space-2)] z-4 m-0 h-[var(--sn-hit-min)] w-[var(--sn-hit-min)]"
          checked={selection.selected}
          onChange={selection.onToggle}
        />
        <SonidoPosterCard {...card} />
      </label>
    );
  }
  return <SonidoPosterCard {...card} onOpen={onClick} />;
}
