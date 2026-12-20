/** Navegação por setas entre cartões (teclado e controle remoto): ←→ pela fileira, ↑↓ entre fileiras. */

export type Dir = 'left' | 'right' | 'up' | 'down';
export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const center = (b: Box) => ({ x: (b.left + b.right) / 2, y: (b.top + b.bottom) / 2 });

/**
 * Vizinho mais próximo na direção pedida. Só vale quem está do lado certo do centro atual; o eixo transversal
 * pesa o dobro, para ←→ ficar na fileira e ↑↓ na coluna em vez de saltar para um cartão em diagonal.
 */
export const pickNeighbor = (boxes: readonly Box[], from: number, dir: Dir): number | null => {
  const origin = boxes[from];
  if (!origin) return null;
  const o = center(origin);
  const horizontal = dir === 'left' || dir === 'right';
  let best: number | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  boxes.forEach((box, i) => {
    if (i === from) return;
    const c = center(box);
    const along = horizontal ? c.x - o.x : c.y - o.y;
    const across = Math.abs(horizontal ? c.y - o.y : c.x - o.x);
    const ahead = dir === 'right' || dir === 'down' ? along : -along;
    if (ahead <= 0) return;
    const score = ahead + across * 2;
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
};

const KEYS: Record<string, Dir> = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down' };
const CARD = '[data-slot="poster-card"]';
const TYPING = /^(INPUT|SELECT|TEXTAREA)$/;

/** Cartão que o foco pode alcançar de verdade: desenhado, visível e fora de áreas `inert`. */
const isReachable = (el: HTMLElement): boolean =>
  el.offsetParent !== null && getComputedStyle(el).visibility !== 'hidden' && !el.closest('[inert]');

/** Quem recebe o foco: o próprio cartão (botão/link) ou, no modo seleção (`<label>`), a caixa de marcação dentro dele. */
const focusable = (card: HTMLElement): HTMLElement =>
  card.matches('a, button') ? card : (card.querySelector<HTMLElement>('input, button, a[href]') ?? card);

/** Liga as setas globalmente; só age com o foco já num cartão, então não rouba rolagem nem campos de texto. */
export const installSpatialNav = (): void => {
  document.addEventListener('keydown', (e) => {
    const dir = KEYS[e.key];
    const active = document.activeElement as HTMLElement | null;
    if (!dir || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (!active || active.isContentEditable) return;
    // No modo seleção o foco está na caixa de marcação do cartão; qualquer outro campo continua com as próprias setas.
    if (TYPING.test(active.tagName) && !(active instanceof HTMLInputElement && active.type === 'checkbox' && active.closest(CARD))) return;
    const current = active.closest<HTMLElement>(CARD);
    if (!current || document.querySelector('dialog[open], [aria-modal="true"]')) return;
    const cards = [...document.querySelectorAll<HTMLElement>(CARD)].filter(isReachable);
    const boxes = cards.map((c) => c.getBoundingClientRect());
    const next = pickNeighbor(boxes, cards.indexOf(current), dir);
    if (next === null) return;
    const target = cards[next];
    if (!target) return;
    const el = focusable(target);
    el.focus({ preventScroll: true });
    // Só engole a tecla se o foco mudou: cartão que não aceita foco não pode deixar a seta morta.
    if (document.activeElement !== el) return;
    e.preventDefault();
    target.scrollIntoView({ block: 'nearest', inline: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
};
