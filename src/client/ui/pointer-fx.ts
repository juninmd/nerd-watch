/** Luz e inclinação sob o ponteiro: um único listener global escreve CSS vars, sem render do React. */
const FINE = '(hover: hover) and (pointer: fine)';
const CALM = '(prefers-reduced-motion: reduce)';

export const startPointerFx = (root: HTMLElement = document.documentElement): void => {
  if (!matchMedia(FINE).matches || matchMedia(CALM).matches) return;
  let frame = 0;
  let last: PointerEvent | null = null;
  const apply = (): void => {
    frame = 0;
    const e = last;
    if (!e) return;
    root.style.setProperty('--cx', `${e.clientX}px`);
    root.style.setProperty('--cy', `${e.clientY}px`);
    const card = (e.target as Element | null)?.closest<HTMLElement>('.poster-card');
    if (!card) return;
    const r = card.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const py = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    card.style.setProperty('--nw-mx', `${Math.round(px * 100)}%`);
    card.style.setProperty('--nw-my', `${Math.round(py * 100)}%`);
    card.style.setProperty('--nw-ry', `${((px - 0.5) * 14).toFixed(1)}deg`);
    card.style.setProperty('--nw-rx', `${((0.5 - py) * 14).toFixed(1)}deg`);
  };
  document.addEventListener(
    'pointermove',
    (e) => {
      last = e;
      if (!frame) frame = requestAnimationFrame(apply);
    },
    { passive: true },
  );
};
