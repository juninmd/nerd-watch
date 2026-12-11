/** Transição entre telas. Respeita `prefers-reduced-motion`. */
const calm = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export type SwapDirection = 'forward' | 'back';

export interface SwapOptions {
  /** Sentido da navegação: define para que lado a tela antiga sai e a nova entra. */
  direction?: SwapDirection;
}

/** Último cartão de título clicado: a arte dele vira o elemento compartilhado que "voa" até a ficha aberta. */
let lastPoster: HTMLElement | null = null;
if (typeof document !== 'undefined') {
  const root = document.documentElement;
  document.addEventListener(
    'click',
    (event) => {
      const card = (event.target as Element | null)?.closest?.<HTMLElement>('.poster-card');
      root.style.setProperty('--vt-x', `${event.clientX}px`);
      root.style.setProperty('--vt-y', `${event.clientY}px`);
      lastPoster = card?.querySelector<HTMLElement>('.sn-poster-card__art') ?? null;
    },
    { capture: true, passive: true },
  );
}

const SHARED = 'poster-fly';

/**
 * Troca o conteúdo da tela com a View Transitions API: a tela antiga sai e a nova entra (deslizando para o
 * sentido da navegação), e a arte do cartão clicado se transforma na arte da ficha. Sem suporte (ou com
 * movimento reduzido) a troca é direta. A promessa resolve quando o DOM novo já está no lugar (não espera a
 * animação terminar), então foco e rolagem não atrasam.
 */
export const swapView = (update: () => void, { direction = 'forward' }: SwapOptions = {}): Promise<void> => {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => { updateCallbackDone: Promise<void>; ready?: Promise<void>; finished?: Promise<void> } };
  if (calm() || typeof doc.startViewTransition !== 'function') {
    update();
    return Promise.resolve();
  }
  const root = document.documentElement;
  root.dataset.vt = direction;
  const source = direction === 'forward' ? lastPoster : null;
  lastPoster = null;
  if (source?.isConnected) source.style.viewTransitionName = SHARED;
  const transition = doc.startViewTransition(() => {
    if (source) source.style.viewTransitionName = '';
    update();
    document.querySelector<HTMLElement>('.nw-detail-hero .sn-hero__poster')?.style.setProperty('view-transition-name', SHARED);
  });
  // Navegar de novo no meio da animação cancela a anterior: `ready`/`finished` rejeitam, e isso é esperado.
  transition.ready?.catch(() => undefined);
  transition.finished?.catch(() => undefined).finally(() => {
    delete root.dataset.vt;
    document.querySelector<HTMLElement>('.nw-detail-hero .sn-hero__poster')?.style.removeProperty('view-transition-name');
  });
  // Erro ao desenhar a tela continua aparecendo no console; só não vira promessa rejeitada sem dono.
  return transition.updateCallbackDone.catch((err: unknown) => console.error(err));
};
