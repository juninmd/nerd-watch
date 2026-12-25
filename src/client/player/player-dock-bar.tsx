import { Button, Slider, Stack, Text } from '@juninmd/sonido';
import { useLayoutEffect, useRef } from 'react';
import { navigate } from '../app/router.ts';
import { Icon } from '../ui/icon.tsx';
import { formatDuration } from '../ui/time-format.ts';
import { CaptionsControl } from './player-captions-view.tsx';
import {
  attachDockSlot,
  canStep,
  getCast,
  getDockSubtitle,
  getNowPlaying,
  getVideo,
  restoreMinimizedPlayer,
  stepPlayer,
  stopPlayer,
  togglePlay,
} from './player-dock.ts';
import { isBuffering } from './player-buffering.ts';
import { seekVideo } from './player-keyboard.ts';
import { canPip, togglePip } from './player-pip.ts';
import { PlayerOverlays } from './player-overlays.tsx';
import { SleepTimerControl } from './sleep-timer-control.tsx';
import { MAX_SPEED, MIN_SPEED, nextSpeed, SEEK_SECONDS } from './player-seek.ts';
import { MediaBadge } from './player-stage.tsx';
import { usePlayerUi } from './player-ui-store.ts';

const SEEK_STEPS = 1000;

const timeLabel = (video: HTMLVideoElement, d: number): string =>
  `${formatDuration(Math.floor(video.currentTime)) ?? '0:00'}${d ? ` / ${formatDuration(Math.floor(d))}` : ''}`;

/**
 * Barra fixa do player, montada uma vez pela casca: só aparece depois de "Minimizar". A vaga `.dock-video` guarda o
 * `<video>` global enquanto nenhum palco o mostra grande (o elemento nasce aqui, em `attachDockSlot`).
 */
export function PlayerDock() {
  usePlayerUi();
  const now = getNowPlaying();
  const video = getVideo();
  const docked = now?.mode === 'dock';
  const dockRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const dock = dockRef.current;
    const app = dock?.closest<HTMLElement>('#app');
    if (!docked || !dock || !app) return;
    const measure = () => app.style.setProperty('--nw-dock-height', `${dock.offsetHeight}px`);
    const observer = new ResizeObserver(measure);
    measure();
    observer.observe(dock);
    return () => {
      observer.disconnect();
      app.style.removeProperty('--nw-dock-height');
    };
  }, [docked]);
  const playing = !!video && !video.paused && !video.ended;
  const buffering = !!video && isBuffering(video);
  const d = video && Number.isFinite(video.duration) ? video.duration : 0;
  const rate = video?.playbackRate ?? 1;
  const casting = getCast()?.isActive() ?? false;
  const expand = () => {
    if (now && !restoreMinimizedPlayer()) navigate(now.item.route);
  };

  return (
    // `#dock` fica fora da transição de tela (effects.css): o vídeo não pisca nem congela ao navegar.
    <div id="dock">
      <section
        className="dock fixed inset-x-0 bottom-[var(--nw-tabs-inset)] z-30 grid grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,2fr)_auto_auto] items-center gap-[var(--sn-space-3)] border-t border-t-[color:var(--sn-color-border-soft)] [border-top-style:solid] bg-[var(--sn-color-surface)] px-[var(--sn-space-4)] py-[var(--sn-space-2)] [&[hidden]]:hidden max-[1120px]:grid-cols-[auto_minmax(0,1fr)_auto_auto] max-[880px]:grid-cols-[auto_minmax(0,1fr)_auto] pointer-coarse:[&_.sn-button]:min-h-[var(--sn-hit)] pointer-coarse:[&_.sn-button]:min-w-[var(--sn-hit)]"
        ref={dockRef}
        aria-label="Player de vídeo"
        hidden={!docked}
      >
        <div
          className="media-host [&_video]:aspect-[16/9] [&_video]:w-24 [&_video]:object-contain max-[880px]:[&_video]:w-16"
          ref={attachDockSlot}
        >
          {docked && <MediaBadge />}
        </div>
        <div className="grid min-w-0" aria-live="polite">
          <Button className="min-w-0 justify-start overflow-hidden text-ellipsis whitespace-nowrap" variant="link" onClick={expand}>
            {now?.item.title ?? ''}
          </Button>
          <Text as="small" tone="faint" truncate>
            {getDockSubtitle()}
          </Text>
        </div>
        <Stack
          direction="row"
          gap="xs"
          align="stretch"
          wrap={false}
          className="max-[880px]:col-span-full max-[880px]:order-1"
        >
          <Button
            className="max-[880px]:hidden"
            variant="ghost"
            size="icon"
            aria-label="Vídeo anterior"
            disabled={!canStep(-1)}
            onClick={() => stepPlayer(-1)}
          >
            <Icon name="skipPrev" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Voltar 10 segundos"
            onClick={() => video && seekVideo(video, -SEEK_SECONDS)}
          >
            <Icon name="replay10" />
          </Button>
          <Button
            className={buffering ? 'motion-safe:animate-pulse' : undefined}
            variant="primary"
            size="icon"
            aria-label={playing ? 'Pausar' : 'Reproduzir'}
            aria-busy={buffering || undefined}
            title={buffering ? 'Carregando…' : undefined}
            onClick={togglePlay}
          >
            <Icon name={playing ? 'pause' : 'play'} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Avançar 10 segundos"
            onClick={() => video && seekVideo(video, SEEK_SECONDS)}
          >
            <Icon name="forward10" />
          </Button>
          <Button
            className="max-[880px]:hidden"
            variant="ghost"
            size="icon"
            aria-label="Próximo vídeo"
            disabled={!canStep(1)}
            onClick={() => stepPlayer(1)}
          >
            <Icon name="skipNext" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            aria-label={`Velocidade de reprodução: ${rate}x. Alterar`}
            onClick={() => {
              if (video)
                video.playbackRate = video.playbackRate >= MAX_SPEED ? MIN_SPEED : nextSpeed(video.playbackRate, 1);
            }}
          >
            {rate}x
          </Button>
          {docked && <CaptionsControl />}
        </Stack>
        <Slider
          className="max-[1120px]:order-1 max-[1120px]:col-span-full max-[880px]:hidden [&_.sn-slider__meta]:absolute [&_.sn-slider__meta]:overflow-hidden [&_.sn-slider__meta]:[clip-path:inset(50%)]"
          label="Posição do vídeo"
          min={0}
          max={SEEK_STEPS}
          value={video && d ? Math.round((video.currentTime / d) * SEEK_STEPS) : 0}
          format={() => (video ? timeLabel(video, d) : '0:00')}
          onChange={(v) => {
            if (video && d) video.currentTime = (v / SEEK_STEPS) * d;
          }}
        />
        <Text as="span" tone="dim" numeric truncate className="max-[1120px]:hidden" aria-hidden="true">
          {video ? timeLabel(video, d) : ''}
        </Text>
        <Stack direction="row" gap="xs" align="stretch" wrap={false}>
          {docked && <SleepTimerControl />}
          <Button
            className={casting ? 'cast-active' : undefined}
            variant="ghost"
            size="icon"
            aria-label="Enviar para a TV"
            aria-pressed={casting}
            onClick={() => getCast()?.open()}
          >
            <Icon name="cast" />
          </Button>
          {video && canPip() && (
            <Button
              className="max-[880px]:hidden"
              variant="ghost"
              size="icon"
              aria-label="Imagem sobre imagem"
              aria-pressed={!!document.pictureInPictureElement}
              onClick={() => togglePip(video)}
            >
              <Icon name="pip" />
            </Button>
          )}
          <Button variant="ghost" size="icon" aria-label="Expandir player" onClick={expand}>
            <Icon name="expand" />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Fechar player" onClick={stopPlayer}>
            <Icon name="x" />
          </Button>
        </Stack>
        {docked && <PlayerOverlays />}
      </section>
    </div>
  );
}
