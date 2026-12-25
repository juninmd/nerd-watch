/** Player no modo TV: o vídeo enche a tela, as setas procuram e a barra some sozinha. */
import { navigate } from '../app/router.ts';
import { canStep, getPageStage, getVideo, stepPlayer, togglePlay } from '../player/player-dock.ts';
import { seekVideo } from '../player/player-keyboard.ts';
import { focusablesIn, isSlider, openLayer } from './tv-focusables.ts';
import { seekStep, type TvKey } from './tv-keys.ts';
import { isTvMode } from './tv-mode.ts';

const CINEMA = 'data-tv-cinema';
/** Com a barra em foco e o vídeo tocando, o foco volta ao vídeo depois deste tempo e a barra some. */
const BAR_IDLE_MS = 6000;

let idleTimer: ReturnType<typeof setTimeout> | undefined;

/** `<video>` com algo carregado (grande ou minimizado). */
const loadedVideo = (): HTMLVideoElement | null => {
  const v = getVideo();
  return v && !v.hidden && (v.currentSrc || v.srcObject) ? v : null;
};

export const inCinema = (): boolean => document.documentElement.hasAttribute(CINEMA);
export const stageOf = (el: Element | null): HTMLElement | null => {
  const stage = getPageStage();
  return stage && el && stage.contains(el) ? stage : null;
};

const wakeControls = (): void => {
  getPageStage()?.dispatchEvent(new Event('nw:wake'));
};

export const enterCinema = (): void => {
  const v = loadedVideo();
  if (!isTvMode() || !v || !getPageStage()?.contains(v)) return;
  document.documentElement.setAttribute(CINEMA, '');
  // Diálogo ou menu aberto por cima continua com o foco dele.
  if (!openLayer() && !stageOf(document.activeElement)?.querySelector('[data-tv-autofocus]:focus')) v.focus({ preventScroll: true });
};

export const leaveCinema = (): void => {
  if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
  document.documentElement.removeAttribute(CINEMA);
};

const seek = (v: HTMLVideoElement, dir: -1 | 1, repeats: number): void => {
  seekVideo(v, dir * seekStep(repeats));
  wakeControls();
};

/** Teclas de mídia do controle: valem em qualquer tela, com o foco onde estiver. `false` = não há vídeo para comandar. */
export const mediaKey = (key: TvKey, repeats: number): boolean => {
  const v = loadedVideo();
  if (!v) return false;
  switch (key) {
    case 'playPause':
      togglePlay();
      break;
    case 'play':
      if (v.paused) togglePlay();
      break;
    case 'pause':
      if (!v.paused) togglePlay();
      break;
    case 'stop':
      if (!v.paused) togglePlay();
      leaveCinema();
      break;
    case 'rewind':
      seek(v, -1, repeats);
      break;
    case 'forward':
      seek(v, 1, repeats);
      break;
    case 'next':
      if (canStep(1)) stepPlayer(1);
      break;
    case 'prev':
      if (canStep(-1)) stepPlayer(-1);
      break;
    default:
      return false;
  }
  wakeControls();
  return true;
};

const armIdle = (): void => {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    const v = loadedVideo();
    const active = document.activeElement;
    if (!inCinema() || !v || v.paused || openLayer() || !stageOf(active) || active?.hasAttribute('data-tv-autofocus')) return;
    v.focus({ preventScroll: true });
    wakeControls();
  }, BAR_IDLE_MS);
};

/** Setas e OK com o foco no palco. `false` = o palco não quis a tecla, a navegação comum decide. */
export const stageKey = (key: TvKey, repeats: number, move: (scope: HTMLElement) => boolean): boolean => {
  const v = loadedVideo();
  if (!v) return false;
  // O botão focado pode sumir (contagem do próximo vídeo): em tela inteira o foco nunca escapa para a tela de trás.
  if (inCinema() && !stageOf(document.activeElement)) v.focus({ preventScroll: true });
  const active = document.activeElement as HTMLElement | null;
  const stage = stageOf(active);
  if (!stage || !active) return false;
  wakeControls();
  armIdle();
  const onVideo = active === v || active === stage;
  if (key === 'left' || key === 'right') {
    const dir = key === 'left' ? -1 : 1;
    if (!onVideo && !isSlider(active) && move(stage)) return true;
    // No botão "Pular abertura" as setas continuam procurando no vídeo; no resto da barra, a ponta da linha é a ponta.
    if (onVideo || isSlider(active) || active.hasAttribute('data-tv-autofocus')) seek(v, dir, repeats);
    return true;
  }
  if (key === 'ok') {
    if (!onVideo) return false;
    if (!inCinema()) {
      enterCinema();
      if (v.paused) togglePlay();
    } else togglePlay();
    return true;
  }
  if (!inCinema()) return false;
  if (key === 'up' || key === 'down') {
    if (onVideo) {
      const inside = focusablesIn(stage).filter((el) => el !== v);
      const play = inside.find((el) => el.matches('.sn-video__btn')) ?? inside[0];
      play?.focus({ preventScroll: true });
    } else if (!move(stage) && key === 'up') v.focus({ preventScroll: true });
    return true;
  }
  return false;
};

/** Voltar no player: da barra para o vídeo, do vídeo para a tela normal; daí em diante é o Voltar comum. */
export const stageBack = (): boolean => {
  const v = loadedVideo();
  if (!inCinema()) return false;
  const active = document.activeElement;
  if (v && active !== v && stageOf(active) && !v.paused) {
    v.focus({ preventScroll: true });
    return true;
  }
  leaveCinema();
  return true;
};

/** Sem histórico no app (a TV abriu direto no vídeo), Voltar leva ao Início em vez de sair. */
export const goHome = (): void => navigate('/');

export const installTvPlayer = (): void => {
  document.addEventListener(
    'playing',
    (e) => {
      if (e.target === getVideo() && !inCinema()) enterCinema();
    },
    true,
  );
  document.addEventListener('ended', (e) => e.target === getVideo() && wakeControls(), true);
  // Botões que valem só por um instante (pular abertura, próximo episódio) recebem o foco: OK já os aciona.
  new MutationObserver((records) => {
    if (!inCinema() || openLayer()) return;
    for (const record of records) {
      for (const node of record.addedNodes) {
        if (!(node instanceof HTMLElement)) continue;
        const target = node.matches('[data-tv-autofocus]') ? node : node.querySelector<HTMLElement>('[data-tv-autofocus]');
        if (target && stageOf(target)) target.focus({ preventScroll: true });
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
};
