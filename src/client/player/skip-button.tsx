import { Button } from '@juninmd/sonido';
import type { SkipSegmentDto } from '../api/skip-times.ts';
import { Icon } from '../ui/icon.tsx';
import { SKIP_LABEL } from './skip-segments.ts';

/**
 * A barra do Sonido tem um respiro transparente no topo que também recebe o clique: o botão fica uma camada acima dela,
 * senão o clique cai na barra. Menu aberto volta a cobrir o botão. A posição é a mesma com a barra oculta: se
 * descesse, o botão fugiria do dedo quando o toque acorda os controles. No modo TV a barra é mais alta.
 */
const PLACE =
  'absolute right-[var(--sn-space-4)] bottom-[6.5rem] [[data-tv-cinema]_&]:bottom-[8.5rem] z-[calc(var(--sn-z-raised)+1)] pointer-events-auto [:has([aria-expanded=true])>&]:z-auto';

/** "Pular abertura", "Pular recapitulação" ou "Pular créditos", sobre o vídeo enquanto o trecho toca. */
export function SkipButton({ segment, onSkip }: { segment: SkipSegmentDto; onSkip(to: number): void }) {
  return (
    <Button
      className={PLACE}
      variant="secondary"
      data-tv-autofocus=""
      iconEnd={<Icon name="skipNext" size="sm" />}
      onClick={() => onSkip(segment.end)}
    >
      {SKIP_LABEL[segment.kind]}
    </Button>
  );
}
