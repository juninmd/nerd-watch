import { pointerGlow } from './pointer-glow.ts';

const CARD = '.poster-card, .card';

/**
 * Brilho e inclinação que seguem o ponteiro nos cartões. Um único listener delegado no documento (em vez de um por
 * cartão) e escrita só no próximo frame: a lista pode ter centenas de pôsteres sem custo por elemento.
 * Ponteiro grosso ou "reduzir movimento" desligam o efeito por completo.
 */
export const installCardPointer = (): (() => void) => {
  if (typeof window === 'undefined') return () => {};
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return () => {};
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};

  let frame = 0;
  let last: PointerEvent | null = null;

  const write = (): void => {
    frame = 0;
    if (!last) return;
    const card = (last.target as Element | null)?.closest<HTMLElement>(CARD);
    if (!card) return;
    const glow = pointerGlow(card.getBoundingClientRect(), last.clientX, last.clientY);
    card.style.setProperty('--mx', `${glow.mx}%`);
    card.style.setProperty('--my', `${glow.my}%`);
    card.style.setProperty('--rx', `${glow.rx}deg`);
    card.style.setProperty('--ry', `${glow.ry}deg`);
  };

  const onMove = (event: PointerEvent): void => {
    last = event;
    if (!frame) frame = requestAnimationFrame(write);
  };

  const onOut = (event: PointerEvent): void => {
    const card = (event.target as Element | null)?.closest<HTMLElement>(CARD);
    if (!card || card.contains(event.relatedTarget as Node | null)) return;
    for (const prop of ['--mx', '--my', '--rx', '--ry']) card.style.removeProperty(prop);
  };

  document.addEventListener('pointermove', onMove, { passive: true });
  document.addEventListener('pointerout', onOut, { passive: true });
  return () => {
    document.removeEventListener('pointermove', onMove);
    document.removeEventListener('pointerout', onOut);
    if (frame) cancelAnimationFrame(frame);
  };
};
