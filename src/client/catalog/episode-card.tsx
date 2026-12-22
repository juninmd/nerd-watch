import { Artwork, Button } from '@juninmd/sonido';
import { useState } from 'react';
import { Icon } from '../ui/icon.tsx';
import { episodeCode, type EpisodeState, type EpisodeView } from './episode-browser-model.ts';
import { dateLabel } from './tvmaze-view.ts';

export interface EpisodeCardProps {
  ep: EpisodeView;
  state: EpisodeState;
  onOpen: () => void;
  /** Ausente = série fora da sua lista (sem botão de marcar). */
  onMark?: () => Promise<void>;
  /** Texto sobre a arte do episódio marcado como atual. */
  currentLabel?: string;
  /** Episódio ainda não visto: imagem desfocada e sinopse escondida até "mostrar". */
  spoiler?: boolean;
  /** Desfocar também a arte do episódio com spoiler (padrão). */
  blur?: boolean;
}

/** Cartão do episódio: um botão invisível cobre o cartão (um só alvo para teclado e leitor) e o ✓ marca até ele. */
export function EpisodeCard({ ep, state, onOpen, onMark, currentLabel = 'Onde você parou', spoiler = false, blur = true }: EpisodeCardProps) {
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(false);
  const hidden = spoiler && !shown;
  const code = episodeCode(ep);
  const label = `${code}, ${ep.name}${state === 'watched' ? ', visto' : state === 'current' ? `, ${currentLabel.toLowerCase()}` : ''}`;
  const facts = [
    ep.rating ? `★ ${ep.rating.toFixed(1)}` : null,
    ep.runtime ? `${ep.runtime} min` : null,
    ep.airDate ? dateLabel(ep.airDate) : 'Data a confirmar',
    ep.tag,
  ].filter(Boolean);
  const mark = () => {
    if (!onMark) return;
    setBusy(true);
    // Sucesso repinta a lista inteira com o marcador novo; só a falha precisa reabilitar o botão.
    onMark().catch(() => setBusy(false));
  };
  return (
    <article className="ep-card" data-state={state} data-hidden={(hidden && blur) || undefined}>
      <div className="ep-card__art" aria-hidden="true">
        <Artwork title={ep.number > 0 ? String(ep.number) : ep.name} src={ep.stillUrl ?? undefined} ratio="wide" />
        {state === 'current' && <span>{currentLabel}</span>}
      </div>
      <div className="ep-card__body">
        <h3>
          {ep.number > 0 && `${ep.number}. `}
          {ep.name}
        </h3>
        <p className="facts">
          {facts.map((fact) => (
            <span key={String(fact)}>{fact}</span>
          ))}
        </p>
        {ep.overview && !hidden && <p className="ep-card__overview">{ep.overview}</p>}
        {ep.overview && hidden && (
          <button type="button" className="ep-card__reveal" onClick={() => setShown(true)}>
            Mostrar sinopse
          </button>
        )}
      </div>
      <button type="button" className="ep-card__open" aria-label={`${label}: detalhes e onde assistir`} onClick={onOpen} />
      {onMark && state !== 'current' && (
        <Button
          className="ep-card__mark"
          variant="secondary"
          size="icon"
          disabled={busy}
          aria-pressed={state === 'watched'}
          aria-label={`${state === 'watched' ? 'Voltar o marcador para' : 'Marcar visto até'} ${code}`}
          title={state === 'watched' ? 'Visto' : 'Marcar visto até aqui'}
          onClick={mark}
        >
          <Icon name="check" size="sm" />
        </Button>
      )}
    </article>
  );
}
