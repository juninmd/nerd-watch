/**
 * Navegação do modo TV: todo controle da tela alcançável só com ↑ ↓ ← →, OK e Voltar. Ouve na captura, antes dos
 * componentes, e engole a tecla que tratou: menus e abas do Sonido também reagem a setas e andariam duas vezes.
 */
import { hasAppBack } from '../app/scroll-memory.ts';
import { getPageStage } from '../player/player-dock.ts';
import type { Box, Dir } from '../ui/spatial-nav.ts';
import { focusRoute, forgetRouteFocus } from './tv-focus-memory.ts';
import {
  boxOf,
  focusablesIn,
  isChoice,
  isSlider,
  isTextField,
  openDialogEl,
  openLayer,
  openMenu,
  regionOf,
  scrollerOf,
} from './tv-focusables.ts';
import { isFarAway, pickTarget } from './tv-geometry.ts';
import { TIZEN_MEDIA_KEYS, type TvKey, tvKeyOf } from './tv-keys.ts';
import { isTvMode } from './tv-mode.ts';
import { goHome, installTvPlayer, leaveCinema, mediaKey, stageBack, stageKey } from './tv-player.ts';
import { openTvSelect } from './tv-select.tsx';

interface TizenApi {
  tvinputdevice?: { registerKey(name: string): void };
  application?: { getCurrentApplication(): { exit(): void } };
}
const tizen = (): TizenApi | undefined => (window as { tizen?: TizenApi }).tizen;

const isDir = (key: TvKey): key is Dir => key === 'up' || key === 'down' || key === 'left' || key === 'right';
const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

let repeats = 0;
/** Onde o foco estava: se o controle sumir (item removido, lista recarregada), o foco volta para o vizinho mais perto. */
let lastBox: Box | null = null;

/**
 * O teclado da TV abre assim que um campo recebe foco. Passando por ele com as setas o campo fica só de leitura; OK
 * libera a digitação.
 */
const guarded = new WeakSet<HTMLElement>();
const guardField = (el: HTMLElement): void => {
  if (!isTextField(el) || el.readOnly) return;
  el.readOnly = true;
  guarded.add(el);
  el.addEventListener('blur', () => releaseField(el), { once: true });
};
const releaseField = (el: HTMLElement): void => {
  if (isTextField(el) && guarded.delete(el)) el.readOnly = false;
};
const isEditing = (el: Element | null): boolean => isTextField(el) && !el.readOnly;

const focusTv = (el: HTMLElement, smooth = true, block: ScrollLogicalPosition = 'center'): void => {
  guardField(el);
  el.focus({ preventScroll: true });
  const shown = isChoice(el) ? (el.closest('label') ?? el) : el;
  shown.scrollIntoView({ block, inline: 'center', behavior: smooth && !calm() ? 'smooth' : 'auto' });
  lastBox = boxOf(el);
};

const viewOf = (scroller: Element): { top: number; bottom: number } => {
  if (scroller === document.scrollingElement) return { top: 0, bottom: window.innerHeight };
  const r = scroller.getBoundingClientRect();
  return { top: r.top, bottom: r.bottom };
};

/** Rola pouco mais de meia tela; `false` quando já está na ponta. */
const scrollStep = (scroller: Element, dir: Dir): boolean => {
  if (dir !== 'up' && dir !== 'down') return false;
  const room = dir === 'up' ? scroller.scrollTop : scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop;
  if (room <= 2) return false;
  scroller.scrollBy({ top: (dir === 'up' ? -0.6 : 0.6) * scroller.clientHeight, behavior: repeats > 0 || calm() ? 'auto' : 'smooth' });
  return true;
};

/** Anda dentro de `scope`. Devolve `false` se não há para onde ir. */
const move = (dir: Dir, scope: ParentNode, layered: boolean): boolean => {
  // No palco o vídeo fica atrás de tudo e venceria sempre: quem devolve o foco a ele é `stageKey`.
  const all = focusablesIn(scope).filter((el) => scope !== getPageStage() || el.tagName !== 'VIDEO');
  const active = document.activeElement as HTMLElement | null;
  const from = active && all.includes(active) ? active : null;
  if (!from) {
    // Foco no título, no corpo ou num controle que sumiu: o primeiro toque só mostra onde se está.
    const boxes = all.map(boxOf);
    const near = lastBox && !layered ? nearest(lastBox, boxes) : boxes.findIndex((b) => b.bottom > 0);
    const target = all[near] ?? all[0];
    if (target) focusTv(target);
    return target !== undefined;
  }
  const origin = boxOf(from);
  const others = all.filter((el) => el !== from && !from.contains(el));
  const home = regionOf(from);
  const same = layered ? others : others.filter((el) => regionOf(el) === home);
  const index = pickTarget(origin, same.map(boxOf), dir);
  const target = index === null ? undefined : same[index];
  const scroller = scrollerOf(from);
  if (target) {
    if (isFarAway(boxOf(target), viewOf(scroller), dir) && scrollStep(scroller, dir)) return true;
    focusTv(target, repeats === 0);
    return true;
  }
  if (layered) return scrollStep(scroller, dir);
  const inPage = home.id === 'view';
  if (inPage && scrollStep(scroller, dir)) return true;
  if (dir === 'left' || dir === 'right') return false;
  // Fim da região: passa para a vizinha (topo, tela, player minimizado). Ao entrar na tela, o que está visível vence.
  const rest = others.filter((el) => regionOf(el) !== home);
  const boxes = rest.map(boxOf);
  const visible = rest.filter((_, i) => (boxes[i]?.bottom ?? 0) > origin.bottom && (boxes[i]?.top ?? 0) < window.innerHeight);
  const pool = dir === 'down' && visible.length > 0 ? visible : rest;
  const next = pool[pickTarget(origin, pool.map(boxOf), dir) ?? -1];
  if (next) focusTv(next);
  return next !== undefined;
};

const nearest = (origin: Box, boxes: readonly Box[]): number => {
  let best = 0;
  let bestDistance = Number.POSITIVE_INFINITY;
  boxes.forEach((b, i) => {
    const distance = Math.hypot(b.left - origin.left, b.top - origin.top);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = i;
    }
  });
  return best;
};

const pressOk = (el: HTMLElement | null): boolean => {
  if (!el) return false;
  if (el instanceof HTMLSelectElement) {
    openTvSelect(el);
    return true;
  }
  if (isChoice(el)) {
    el.click();
    return true;
  }
  if (isTextField(el) && el.readOnly && guarded.has(el)) {
    // Sair e voltar ao campo é o que faz a TV abrir o teclado agora que ele aceita texto.
    el.blur();
    el.focus({ preventScroll: true });
    return true;
  }
  return false;
};

/** Fecha a camada de cima do jeito que o Esc fecharia. */
const closeLayer = (): boolean => {
  const menu = openMenu();
  if (menu) {
    const target = menu.contains(document.activeElement) ? document.activeElement : menu;
    target?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    return true;
  }
  const dialog = openDialogEl();
  if (!dialog) return false;
  if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
  return true;
};

/** `false` só quando não há mais para onde voltar: a tecla segue para o navegador (ou o app da TV fecha). */
const pressBack = (): boolean => {
  const active = document.activeElement;
  if (isEditing(active) && active instanceof HTMLElement && !openLayer()) {
    guardField(active);
    return true;
  }
  if (closeLayer() || stageBack()) return true;
  if (hasAppBack(history.state)) {
    history.back();
    return true;
  }
  if (location.hash.replace(/^#\/?/, '') !== '') {
    goHome();
    return true;
  }
  const app = tizen()?.application;
  if (!app) return false;
  app.getCurrentApplication().exit();
  return true;
};

const handle = (key: TvKey): boolean => {
  const active = document.activeElement as HTMLElement | null;
  if (key === 'back') return pressBack();
  if (!isDir(key) && key !== 'ok') return mediaKey(key, repeats);
  const layer = openLayer();
  if (isEditing(active)) {
    // Digitando: ← → andam no texto e OK confirma. ↑ ↓ são da lista de sugestões quando o campo tem uma.
    if (key === 'ok' || key === 'left' || key === 'right' || active?.getAttribute('role') === 'combobox') return false;
  }
  if (!layer && stageKey(key, repeats, (stage) => isDir(key) && move(key, stage, true))) return true;
  if (key === 'ok') return pressOk(active);
  if (isSlider(active) && (key === 'left' || key === 'right')) return false;
  move(key, layer ?? document, layer !== null);
  // Mesmo sem vizinho a seta é nossa: solta, ela rolaria a tela ou mudaria o valor de um campo.
  return true;
};

/** Mouse ou o ponteiro do navegador da TV: mostra as setas dos trilhos, que o controle não precisa. */
const trackInput = (): void => {
  const root = document.documentElement;
  document.addEventListener('pointermove', () => root.setAttribute('data-tv-pointer', ''), { passive: true });
  document.addEventListener('keydown', () => root.removeAttribute('data-tv-pointer'), true);
};

export const installTvNav = (): void => {
  for (const name of TIZEN_MEDIA_KEYS) {
    try {
      tizen()?.tvinputdevice?.registerKey(name);
    } catch {
      // controle sem essa tecla, ou página sem a permissão: as setas e o OK continuam valendo
    }
  }
  trackInput();
  installTvPlayer();
  window.addEventListener(
    'keydown',
    (e) => {
      // `isComposing`: o teclado da TV está montando a palavra.
      if (!isTvMode() || e.isComposing || !e.isTrusted) return;
      const key = tvKeyOf(e);
      if (!key) return;
      repeats = e.repeat ? repeats + 1 : 0;
      forgetRouteFocus();
      // Segurar OK ou Voltar não pode disparar em série.
      if (!((key === 'ok' || key === 'back') && e.repeat) && !handle(key)) return;
      e.preventDefault();
      e.stopPropagation();
    },
    true,
  );
};

/** Depois de trocar de tela: põe o foco no lugar certo (ou no cartão de onde a pessoa saiu, ao voltar). */
export const enterRoute = (key: string, revisit: boolean): void => {
  if (!isTvMode()) return;
  leaveCinema();
  lastBox = null;
  focusRoute(key, revisit, (el) => focusTv(el, false, revisit ? 'center' : 'nearest'));
};
