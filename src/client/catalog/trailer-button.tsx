import { Button, Dialog } from '@juninmd/sonido';
import { TrailerFrame } from '../player/trailer-embed.tsx';
import { openOverlay } from '../ui/overlay.tsx';
import { MODAL_WIDTH } from './modal-width.ts';

/** Botão do trailer: abre por cima da ficha, e fechar o diálogo para o vídeo. */
export function TrailerButton({ trailerKey, title }: { trailerKey: string | null | undefined; title: string }) {
  if (!trailerKey) return null;
  return (
    <Button
      variant="ghost"
      size="lg"
      onClick={() =>
        openOverlay((close) => (
          <Dialog open onClose={close} title={`Trailer de ${title}`} className={MODAL_WIDTH}>
            <TrailerFrame trailerKey={trailerKey} />
          </Dialog>
        ))
      }
    >
      Trailer
    </Button>
  );
}
