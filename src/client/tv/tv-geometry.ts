import type { Box, Dir } from '../ui/spatial-nav.ts';

const gap = (aStart: number, aEnd: number, bStart: number, bEnd: number): number => Math.max(0, bStart - aEnd, aStart - bEnd);
const overlap = (aStart: number, aEnd: number, bStart: number, bEnd: number): number => Math.min(aEnd, bEnd) - Math.max(aStart, bStart);

/** Quanto o desvio lateral pesa ao subir ou descer: pouco, para a fileira vizinha vencer a que está mais longe e alinhada. */
const SIDE_WEIGHT = 0.2;
const ALIGN_WEIGHT = 0.05;

interface Span {
  start: number;
  end: number;
}
const size = (s: Span): number => s.end - s.start;
const contains = (a: Span, b: Span): boolean => a.start <= b.start + 1 && a.end >= b.end - 1;

/**
 * Distância à frente no eixo do movimento, ou `null` se o item não está daquele lado. Um controle desenhado dentro do
 * outro (botão de limpar no campo, "marcar visto" no canto do cartão) conta como vizinho se fica para o lado pedido.
 */
const aheadOf = (origin: Span, box: Span, forward: boolean): number | null => {
  const distance = forward ? box.start - origin.end : origin.start - box.end;
  if (distance >= -Math.min(size(origin), size(box)) * 0.3) return Math.max(0, distance);
  if (!contains(origin, box) && !contains(box, origin)) return null;
  const shift = (box.start + box.end - origin.start - origin.end) / 2;
  return (forward ? shift : -shift) > Math.max(size(origin), size(box)) * 0.25 ? 0 : null;
};

const xOf = (b: Box): Span => ({ start: b.left, end: b.right });
const yOf = (b: Box): Span => ({ start: b.top, end: b.bottom });

/** ← → só valem na mesma linha. Um item no canto de um cartão não é da linha dele: chega-se por ↑ ou ↓. */
const sameRow = (a: Span, b: Span): boolean => overlap(a.start, a.end, b.start, b.end) >= Math.min(size(a), size(b)) * 0.3;
const isCorner = (a: Box, b: Box): boolean =>
  (contains(xOf(a), xOf(b)) || contains(xOf(b), xOf(a))) &&
  Math.abs(a.top + a.bottom - b.top - b.bottom) / 2 > Math.max(a.bottom - a.top, b.bottom - b.top) * 0.25;

/**
 * Vizinho na direção pedida entre controles de tamanhos diferentes (botão, cartão, campo). ← → não saem da linha: no
 * fim dela a resposta é `null`. ↑ ↓ escolhem a linha mais próxima e, nela, o item mais alinhado.
 */
export const pickTarget = (origin: Box, boxes: readonly Box[], dir: Dir): number | null => {
  const horizontal = dir === 'left' || dir === 'right';
  const forward = dir === 'right' || dir === 'down';
  let best: number | null = null;
  let bestScore = Number.POSITIVE_INFINITY;
  boxes.forEach((box, i) => {
    if (horizontal && (!sameRow(yOf(origin), yOf(box)) || isCorner(origin, box))) return;
    const ahead = horizontal ? aheadOf(xOf(origin), xOf(box), forward) : aheadOf(yOf(origin), yOf(box), forward);
    if (ahead === null) return;
    const score = horizontal
      ? ahead + Math.abs(box.top + box.bottom - origin.top - origin.bottom) * ALIGN_WEIGHT
      : ahead +
        gap(origin.left, origin.right, box.left, box.right) * SIDE_WEIGHT +
        (contains(xOf(origin), xOf(box)) ? 0 : Math.abs(box.left - origin.left) * ALIGN_WEIGHT);
    if (score < bestScore) {
      bestScore = score;
      best = i;
    }
  });
  return best;
};

/** Alvo longe demais da área visível: primeiro rola, para o texto entre os dois não passar sem ser lido. */
export const isFarAway = (box: Box, view: { top: number; bottom: number }, dir: Dir): boolean => {
  const slack = (view.bottom - view.top) * 0.25;
  if (dir === 'down') return box.top > view.bottom + slack;
  if (dir === 'up') return box.bottom < view.top - slack;
  return false;
};
