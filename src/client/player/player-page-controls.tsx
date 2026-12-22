import { Button, Menu, VideoControls } from '@juninmd/sonido';
import { openPartyDialog, usePartyActive } from '../party/party-host.tsx';
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { Icon } from '../ui/icon.tsx';
import { canStep, getCast, getVideo, stepPlayer, togglePlay } from './player-dock.ts';
import { isBuffering } from './player-buffering.ts';
import { syncOrientationLock } from './fullscreen-orientation.ts';
import { clockLabel } from './player-clock.ts';
import { canPip, togglePip } from './player-pip.ts';
import { SEEK_SECONDS, SPEED_STEPS } from './player-seek.ts';
import { sourceTriggerLabel } from '../addons/stream-switch.ts';
import { getSourceMenu, subscribeSourceMenu } from './player-sources.ts';
import { usePlayerUi } from './player-ui-store.ts';
import { activeSegment, getSkipSegments, SKIP_LABEL, subscribeSkipSegments } from './skip-segments.ts';

const IDLE_MS = 2800;

/* Alvo de 44 px nos toques e em tela estreita. */
const hitTargets = (sel: string): string =>
  ['pointer-coarse', 'max-[640px]']
    .flatMap((v) => [`${v}:[&_${sel}]:min-h-[var(--sn-hit)]`, `${v}:[&_${sel}]:min-w-[var(--sn-hit)]`])
    .join(' ');
/* Menus da barra: gatilho sem moldura e a lista abre para cima, porque a barra fica no rodapé do palco. */
const MENU_BAR =
  '[&_.sn-menu__trigger]:border-0 [&_.sn-menu__trigger]:bg-transparent [&_.sn-menu__trigger]:text-[color:inherit] [&_.sn-menu__list]:top-auto [&_.sn-menu__list]:bottom-[calc(100%_+_6px)]';

const bufferedEnd = (v: HTMLVideoElement): number => {
  for (let i = 0; i < v.buffered.length; i += 1) {
    if (v.buffered.start(i) <= v.currentTime && v.currentTime <= v.buffered.end(i)) return v.buffered.end(i);
  }
  return v.currentTime;
};

const toggleStageFullscreen = (stage: HTMLElement): void => {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  else void stage.requestFullscreen?.().catch(() => undefined);
};

/**
 * Controles da tela de reprodução (palco grande), no lugar da barra nativa do navegador. Mouse parado esconde a barra
 * enquanto toca; qualquer movimento, foco ou pausa traz de volta. Só o palco dono do `<video>` desenha esta barra.
 */
export function PageControls({ stage }: { stage: HTMLElement }) {
  usePlayerUi();
  const segments = useSyncExternalStore(subscribeSkipSegments, getSkipSegments);
  const sources = useSyncExternalStore(subscribeSourceMenu, getSourceMenu);
  const inParty = usePartyActive();
  const video = getVideo();
  const root = useRef<HTMLDivElement>(null);
  const [idle, setIdle] = useState(false);
  const [, setFullscreen] = useState(false);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const playing = !!video && !video.paused && !video.ended;

  const wake = useCallback((): void => {
    setIdle(false);
    stage.classList.remove('pc-hide-cursor');
    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => {
      const v = getVideo();
      // Foco na barra (inclui o menu de velocidade aberto) mantém os controles à vista.
      if (!v || v.paused || root.current?.contains(document.activeElement)) return;
      setIdle(true);
      stage.classList.add('pc-hide-cursor');
    }, IDLE_MS);
  }, [stage]);

  useEffect(() => {
    if (!playing) wake();
  }, [playing, wake]);

  useEffect(() => {
    const v = getVideo();
    if (!v) return;
    const abort = new AbortController();
    const { signal } = abort;
    // Clique no vídeo: mouse alterna play/pause; toque só mostra a barra (o duplo toque é o salto de 10 s).
    v.addEventListener('click', (e) => ((e as PointerEvent).pointerType === 'touch' ? wake() : togglePlay()), {
      signal,
    });
    // No toque, o duplo toque é salto de 10 s: tela cheia por duplo clique só com mouse.
    v.addEventListener('dblclick', () => matchMedia('(pointer: fine)').matches && toggleStageFullscreen(stage), {
      signal,
    });
    document.addEventListener(
      'fullscreenchange',
      () => {
        const full = document.fullscreenElement === stage;
        setFullscreen(full);
        syncOrientationLock(full, matchMedia('(pointer: coarse)').matches, screen.orientation);
      },
      { signal },
    );
    for (const type of ['pointermove', 'pointerdown', 'focusin', 'keydown', 'nw:wake'])
      stage.addEventListener(type, wake, { signal });
    stage.addEventListener('pointerleave', () => !getVideo()?.paused && setIdle(true), { signal });
    wake();
    return () => {
      abort.abort();
      if (idleTimer.current) clearTimeout(idleTimer.current);
      stage.classList.remove('pc-hide-cursor');
    };
  }, [stage, wake]);

  if (!video) return null;
  const d = Number.isFinite(video.duration) ? video.duration : 0;
  const silent = video.muted || video.volume === 0;
  const rate = video.playbackRate;
  const full = document.fullscreenElement === stage;
  const casting = getCast()?.isActive() ?? false;
  const skip = activeSegment(segments, video.currentTime);
  const status = isBuffering(video) ? 'buffering' : playing ? 'playing' : 'paused';

  return (
    <div
      ref={root}
      className={`absolute inset-0 z-[2] pointer-events-none [.watch-stage_video[hidden]~&]:hidden${idle ? ' pc-idle' : ''}`}
    >
      {skip && (
        <Button
          className="absolute right-[var(--sn-space-4)] bottom-[6.5rem] pointer-events-auto [.pc-idle_&]:bottom-[var(--sn-space-6)]"
          variant="secondary"
          data-tv-autofocus=""
          iconEnd={<Icon name="skipNext" size="sm" />}
          onClick={() => {
            video.currentTime = skip.end;
          }}
        >
          {SKIP_LABEL[skip.kind]}
        </Button>
      )}
      {/* Degradê atrás da barra: o texto e os ícones continuam legíveis sobre cena clara. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black/75 to-transparent transition-opacity [.pc-idle_&]:opacity-0"
      />
      <VideoControls
        className={`${hitTargets('.sn-button')} ${hitTargets('.sn-menu__trigger')}`}
        status={status}
        time={{ current: video.currentTime, duration: d }}
        buffered={bufferedEnd(video)}
        marks={segments.map((seg) => ({ start: seg.start, end: seg.end, kind: seg.kind }))}
        onSeek={(t) => {
          video.currentTime = t;
        }}
        onPlayPause={togglePlay}
        skipSeconds={SEEK_SECONDS}
        volume={video.volume}
        muted={silent}
        onVolumeChange={(v) => {
          video.volume = v;
          video.muted = v === 0;
        }}
        onMuteToggle={() => {
          video.muted = !video.muted;
        }}
        rate={rate}
        rates={[...SPEED_STEPS]}
        onRateChange={(r) => {
          video.playbackRate = r;
        }}
        fullscreen={full}
        onFullscreenToggle={() => toggleStageFullscreen(stage)}
        pictureInPicture={!!document.pictureInPictureElement}
        onPictureInPictureToggle={canPip() ? () => togglePip(video) : undefined}
        idle={idle}
        end={
          <span className="pointer-coarse:hidden hidden @[720px]:inline whitespace-nowrap text-[length:var(--sn-text-sm)]" aria-hidden="true">
            {clockLabel(new Date(), video.currentTime, d, rate)}
          </span>
        }
        shortcuts={false}
        start={
          <>
            <Button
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
              aria-label="Próximo vídeo"
              disabled={!canStep(1)}
              onClick={() => stepPlayer(1)}
            >
              <Icon name="skipNext" />
            </Button>
          </>
        }
        actions={
          <>
            {sources && (
              <Menu
                className={MENU_BAR}
                align="end"
                trigger={<span>{sourceTriggerLabel(sources.options)}</span>}
                triggerLabel="Fonte e qualidade"
                items={sources.options.map((o) => ({
                  key: `${o.addonId}:${o.index}`,
                  label: o.label,
                  icon: o.active ? <Icon name="check" size="sm" /> : undefined,
                  onSelect: () => sources.select(o),
                }))}
              />
            )}
            <Button
              className={inParty ? 'cast-active' : undefined}
              variant="ghost"
              size="icon"
              aria-label="Assistir junto"
              title="Assistir junto"
              aria-pressed={inParty}
              onClick={openPartyDialog}
            >
              <Icon name="users" />
            </Button>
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
          </>
        }
      />
    </div>
  );
}
