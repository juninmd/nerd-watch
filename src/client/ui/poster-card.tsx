/** Cartão de título (pôster + nome + meta) com os componentes do Sonido. Substitui `renderCard`. */
import { Artwork, Card } from '@juninmd/sonido';
import type { KeyboardEvent } from 'react';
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
  /** Modo seleção: o clique alterna a marca em vez de abrir o item. */
  selection?: { selected: boolean; onToggle: () => void };
  onClick: () => void;
}

export function PosterCard({ title, posterUrl, meta, status, isPublicDomain, score, flag, selection, onClick }: PosterCardProps) {
  const activate = selection ? selection.onToggle : onClick;
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Enter' || (e.key === ' ' && selection)) {
      e.preventDefault();
      activate();
    }
  };
  const facts = posterFacts({ meta, status, isPublicDomain, score });
  return (
    <Card
      className={`poster-card${selection?.selected ? ' is-selected' : ''}`}
      interactive
      tilt={!selection}
      padding="none"
      tabIndex={0}
      role={selection ? 'checkbox' : 'link'}
      aria-checked={selection ? selection.selected : undefined}
      aria-label={[title, flag?.label, facts.replace('★', 'nota')].filter(Boolean).join(' · ')}
      onClick={activate}
      onKeyDown={onKeyDown}
    >
      <div className={`poster-card__art${status === 'watched' && posterUrl ? ' is-watched' : ''}`}>
        <Artwork title={title} src={posterUrl ?? undefined} ratio="poster" />
      </div>
      <div className="poster-card__meta">
        <div className="poster-card__title">{title}</div>
        {flag && <div className="poster-card__flag">{flag.label}</div>}
        {facts && <div className="poster-card__sub">{facts}</div>}
      </div>
    </Card>
  );
}
