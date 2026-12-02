import { Artwork, Badge, Button, Card, Stack, Text } from '@juninmd/sonido';
import { type CSSProperties, useState } from 'react';
import { Icon } from '../ui/icon.tsx';
import { episodeCode, type EpisodeState, type EpisodeView } from './episode-browser-model.ts';
import { dateLabel } from './tvmaze-view.ts';

/** Sinopse em 2 linhas no cartão; inline porque o Sonido não tem clamp (mesmo caso do Hero da ficha). */
const CLAMP_2_LINES: CSSProperties = {
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
};

export interface EpisodeCardProps {
  ep: EpisodeView;
  state: EpisodeState;
  onOpen: () => void;
  /** Ausente = série fora da sua lista (sem botão de marcar). */
  onMark?: () => Promise<void>;
  /** Episódio ainda não visto: imagem desfocada e sinopse escondida até "mostrar". */
  spoiler?: boolean;
}

/** Cartão do episódio: um botão invisível cobre o cartão (um só alvo para teclado e leitor) e o ✓ marca até ele. */
export function EpisodeCard({ ep, state, onOpen, onMark, spoiler = false }: EpisodeCardProps) {
  const [busy, setBusy] = useState(false);
  const [shown, setShown] = useState(false);
  const hidden = spoiler && !shown;
  const code = episodeCode(ep);
  const label = `${code}, ${ep.name}${state === 'watched' ? ', visto' : state === 'current' ? ', onde você parou' : ''}`;
  const mark = () => {
    if (!onMark) return;
    setBusy(true);
    // Sucesso repinta a lista inteira com o marcador novo; só a falha precisa reabilitar o botão.
    onMark().catch(() => setBusy(false));
  };
  return (
    <Card className={state === 'current' ? '[border-color:var(--sn-color-accent-2)]' : undefined} padding="none">
      <div className={hidden ? '[filter:blur(10px)_brightness(0.6)]' : undefined} aria-hidden="true">
        <Artwork title={ep.name} src={ep.stillUrl ?? undefined} ratio="wide" />
      </div>
      <Stack className="px-[var(--sn-space-4)] py-[var(--sn-space-3)]" gap="xs" align="start">
        <Text tone="accent" numeric weight="medium" size="sm">
          {code}
          {state === 'current' ? ' · onde parou' : ''}
        </Text>
        <h3>{ep.name}</h3>
        <Stack direction="row" gap="sm" align="center" wrap>
          {ep.tag && <Badge tone="accent">{ep.tag}</Badge>}
          {ep.rating ? (
            <Text tone="warning" weight="strong" size="sm">
              ★ {ep.rating.toFixed(1)}
            </Text>
          ) : null}
          <Text tone="dim" size="sm">
            {[ep.runtime ? `${ep.runtime} min` : null, ep.airDate ? dateLabel(ep.airDate) : 'Data a confirmar']
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </Stack>
        {ep.overview && !hidden && (
          <Text as="p" tone="dim" size="sm" className="ep-overview" style={CLAMP_2_LINES}>
            {ep.overview}
          </Text>
        )}
        {ep.overview && hidden && (
          <Button variant="ghost" size="sm" onClick={() => setShown(true)}>
            Sinopse escondida · mostrar
          </Button>
        )}
      </Stack>
      {/* Alvo único para teclado e leitor: cobre o cartão inteiro. */}
      <button
        type="button"
        className="absolute inset-0 z-1 cursor-pointer border-0 bg-transparent focus-visible:[outline:2px_solid_var(--sn-color-accent-2)] focus-visible:[outline-offset:-2px]"
        aria-label={`${label}: detalhes e onde assistir`}
        onClick={onOpen}
      />
      {onMark && state !== 'current' && (
        <Button
          className="absolute top-[var(--sn-space-2)] right-[var(--sn-space-2)] z-2"
          variant={state === 'watched' ? 'primary' : 'secondary'}
          size="icon"
          disabled={busy}
          aria-pressed={state === 'watched'}
          aria-label={`${state === 'watched' ? 'Voltar o marcador para' : 'Marcar visto até'} ${code}`}
          onClick={mark}
        >
          <Icon name="check" size="sm" />
        </Button>
      )}
    </Card>
  );
}
