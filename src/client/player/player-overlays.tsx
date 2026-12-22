import { Button, Stack, Text } from '@juninmd/sonido';
import { useEffect, useRef } from 'react';
import { Icon } from '../ui/icon.tsx';
import { getOverlays } from './player-dock.ts';
import { usePlayerUi } from './player-ui-store.ts';

/** Caixa sobre o palco ou a barra: cobre o vídeo e centraliza o conteúdo (usada também por inline-player e cartões de fim). */
export const OVERLAY_CLASS =
  'absolute inset-0 z-[3] grid place-content-center gap-[var(--sn-space-3)] bg-[color:color-mix(in_srgb,var(--sn-color-bg)_86%,transparent)] px-[var(--sn-space-4)] py-[var(--sn-space-3)] text-[color:var(--sn-color-text)]';

/** Autoplay bloqueado: o botão recebe o foco (leitor de tela anuncia) e o toque dele é o gesto que o navegador exige. */
function TapToPlay({ onPlay }: { onPlay(): void }) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => ref.current?.focus({ preventScroll: true }), []);
  return (
    <Button
      ref={ref}
      className="absolute top-1/2 left-1/2 z-[3] -translate-x-1/2 -translate-y-1/2"
      variant="primary"
      aria-label="Toque para reproduzir"
      iconStart={<Icon name="play" />}
      onClick={onPlay}
    >
      Toque para reproduzir
    </Button>
  );
}

/**
 * Próximo vídeo com contagem cancelável. O texto estático fica numa região `aria-live="polite"` (anunciado uma vez);
 * o número visível muda a cada segundo mas fica `aria-hidden`, para não narrar a contagem inteira.
 */
function UpNext({
  title,
  remaining,
  onPlayNow,
  onCancel,
}: {
  title: string;
  remaining: number;
  onPlayNow(): void;
  onCancel(): void;
}) {
  // O anúncio usa o número do começo da contagem: mudar o texto da região a cada segundo faria o leitor repetir.
  const announced = useRef(remaining);
  return (
    <div className={OVERLAY_CLASS} role="status" aria-live="polite">
      <span className="sn-visually-hidden">
        Próximo vídeo: {title}. Começa em {announced.current} segundos. Cancelar disponível.
      </span>
      <Stack direction="column" align="center" gap="xs" aria-hidden="true">
        <Text as="small" tone="faint">
          Próximo vídeo
        </Text>
        <Text size="lg" weight="strong">
          {title}
        </Text>
        <Text tone="faint">Começa em {remaining}s</Text>
      </Stack>
      <Stack direction="row" justify="center" gap="sm" wrap>
        <Button variant="primary" size="sm" data-tv-autofocus="" onClick={onPlayNow}>
          Reproduzir agora
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Cancelar
        </Button>
      </Stack>
    </div>
  );
}

/** Overlays do player no lugar onde o vídeo está (palco da página ou barra fixa); quem chama decide se desenha. */
export function PlayerOverlays() {
  usePlayerUi();
  const overlays = getOverlays();
  const state = overlays.state();
  if (!state) return null;
  if (state.kind === 'tap') return <TapToPlay onPlay={overlays.tap} />;
  return (
    <UpNext
      key={state.title}
      title={state.title}
      remaining={state.remaining}
      onPlayNow={overlays.playNow}
      onCancel={overlays.cancelUpNext}
    />
  );
}
