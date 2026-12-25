import { type CSSProperties, type ReactNode, useCallback, useLayoutEffect, useState } from 'react';
import { getMediaBadge } from './media-fallback.ts';
import { PlayerOverlays } from './player-overlays.tsx';
import { CaptionsControl } from './player-captions-view.tsx';
import { getPageStage, getVideo, releaseStage } from './player-dock.ts';
import { PageControls } from './player-page-controls.tsx';
import { usePlayerUi } from './player-ui-store.ts';

/** Selo com o caminho de reprodução (direto, remux, transcodificado) e o progresso da conversão. */
export function MediaBadge() {
  usePlayerUi();
  const { text, title } = getMediaBadge();
  return (
    <span className="media-badge" role="status" title={title || undefined} hidden={text === ''}>
      {text}
    </span>
  );
}

export interface PlayerStageProps {
  className?: string;
  /** Embeds usam uma proporção conhecida, sem ler as dimensões do vídeo global. */
  embedded?: boolean;
  /** Entrega o nó do palco quando monta (null ao desmontar): quem chama passa a `showInPage`. */
  onStage?(stage: HTMLElement | null): void;
  /** Camadas próprias da tela (iframe de embed, cartão de fim) por cima do vídeo. */
  children?: ReactNode;
}

/**
 * Palco ajustado à proporção da mídia, onde o `<video>` global aparece grande. O elemento é movido para cá por `showInPage`; se outro palco
 * assumir o vídeo, este fica só com as próprias camadas. Ao desmontar, o vídeo volta para a barra antes de o nó sair.
 */
/* `watch-stage` fica como gancho: o teclado (tela cheia) e a barra (cursor) o procuram pela classe. */
const STAGE_CLASS =
  'watch-stage media-host @container relative mx-auto aspect-(--nw-video-ratio) w-[min(100%,calc(var(--nw-stage-max,78dvh)*var(--nw-video-ratio)))] overflow-hidden bg-black [&_video]:block [&_video]:size-full [&_video]:border-0 [&_video]:object-contain [&_video]:touch-manipulation [&_video[hidden]]:hidden fullscreen:size-full fullscreen:aspect-auto [&.pc-hide-cursor]:cursor-none';

/* Modo TV: o palco com o vídeo enche a tela por CSS. A API de tela cheia exige um gesto que a TV nem sempre reconhece. */
const TV_CINEMA =
  '[[data-tv-cinema]_&:has(>video)]:fixed [[data-tv-cinema]_&:has(>video)]:inset-0 [[data-tv-cinema]_&:has(>video)]:z-40 [[data-tv-cinema]_&:has(>video)]:m-0 [[data-tv-cinema]_&:has(>video)]:aspect-auto [[data-tv-cinema]_&:has(>video)]:h-dvh [[data-tv-cinema]_&:has(>video)]:w-screen';

export function PlayerStage({ className, embedded, onStage, children }: PlayerStageProps) {
  usePlayerUi();
  const [el, setEl] = useState<HTMLDivElement | null>(null);
  const ref = useCallback(
    (node: HTMLDivElement | null) => {
      setEl(node);
      onStage?.(node);
    },
    [onStage],
  );
  useLayoutEffect(
    () => () => {
      if (el) releaseStage(el);
    },
    [el],
  );
  const owns = el !== null && getPageStage() === el;
  const video = owns && !embedded ? getVideo() : null;
  const ratio = video?.videoWidth && video.videoHeight ? video.videoWidth / video.videoHeight : 16 / 9;
  const style = { '--nw-video-ratio': ratio } as CSSProperties;
  return (
    <div ref={ref} tabIndex={-1} className={`${STAGE_CLASS} ${TV_CINEMA}${className ? ` ${className}` : ''}`} style={style}>
      {children}
      {owns && (
        <>
          <MediaBadge />
          <PageControls stage={el} />
          <CaptionsControl className="captions-control absolute top-[var(--sn-space-3)] right-[var(--sn-space-3)]" />
          <PlayerOverlays />
        </>
      )}
    </div>
  );
}
