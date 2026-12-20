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

/** Liga as setas globalmente; só age com o foco já num cartão, então não rouba rolagem nem campos de texto. */
export const installSpatialNav = (): void => {
  document.addEventListener('keydown', (e) => {
    const dir = KEYS[e.key];
    const active = document.activeElement as HTMLElement | null;
    if (!dir || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    if (!active || TYPING.test(active.tagName) || active.isContentEditable) return;
    const current = active.closest<HTMLElement>(CARD);
    if (!current || document.querySelector('dialog[open]')) return;
    const cards = [...document.querySelectorAll<HTMLElement>(CARD)].filter((c) => c.offsetParent !== null);
    const boxes = cards.map((c) => c.getBoundingClientRect());
    const next = pickNeighbor(boxes, cards.indexOf(current), dir);
    if (next === null) return;
    e.preventDefault();
    const target = cards[next];
    target?.focus({ preventScroll: true });
    target?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
};
