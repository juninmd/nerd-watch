/** Cartão de título (pôster + nome + meta) com os componentes do Sonido. Substitui `renderCard`. */
import { Artwork } from '@juninmd/sonido';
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
  const activate = onClick;
  const facts = posterFacts({ meta, status, isPublicDomain, score });
  const label = [title, flag?.label, facts.replace('★', 'nota')].filter(Boolean).join(' · ');
  const content = (
    <>
      <span className={`poster-card__art${status === 'watched' && posterUrl ? ' is-watched' : ''}`}>
        <Artwork title={title} src={posterUrl ?? undefined} ratio="poster" decorative />
        {selection && (
          <span className="poster-card__check" aria-hidden>
            {selection.selected ? '✓' : ''}
          </span>
        )}
      </span>
      <span className="poster-card__meta">
        <span className="poster-card__title">{title}</span>
        {flag && <span className="poster-card__flag">{flag.label}</span>}
        {facts && <span className="poster-card__sub">{facts}</span>}
      </span>
    </>
  );
  const className = `poster-card${selection?.selected ? ' is-selected' : ''}`;

  // Em modo seleção o cartão é uma etiqueta de caixa de marcação; fora dele, um botão que abre o título.
  if (selection) {
    return (
      <label className={className}>
        <input
          type="checkbox"
          className="poster-card__input"
          checked={selection.selected}
          onChange={selection.onToggle}
          aria-label={label}
        />
        {content}
      </label>
    );
  }
  return (
    <button type="button" className={className} aria-label={label} onClick={activate}>
      {content}
    </button>
  );
}
