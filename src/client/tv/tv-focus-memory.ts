/** Foco por tela: ao voltar da ficha, o controle continua no mesmo cartão; numa tela nova, cai na ação principal. */
import { focusablesIn, openLayer } from './tv-focusables.ts';

export interface FocusMark {
  label: string;
  index: number;
}

const WAIT_MS = 5000;
const marks = new Map<string, FocusMark>();
let stop: (() => void) | null = null;

const labelOf = (el: HTMLElement): string => (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 80);

/** O mesmo rótulo pode se repetir (um título em dois trilhos): entre iguais, vence o da posição mais próxima. */
export const matchMark = (labels: readonly string[], mark: FocusMark): number | null => {
  let best: number | null = null;
  labels.forEach((label, i) => {
    if (label !== mark.label) return;
    if (best === null || Math.abs(i - mark.index) < Math.abs(best - mark.index)) best = i;
  });
  return best;
};

const view = (): HTMLElement | null => document.getElementById('view');

/** Chamado antes de a tela sair, com ela ainda desenhada. */
export const rememberRouteFocus = (key: string): void => {
  const root = view();
  const active = document.activeElement;
  if (!root || !(active instanceof HTMLElement) || !root.contains(active)) return;
  const index = focusablesIn(root).indexOf(active);
  if (index >= 0) marks.set(key, { label: labelOf(active), index });
};

/** A pessoa já apertou uma tecla: não mexe mais no foco por conta própria. */
export const forgetRouteFocus = (): void => {
  stop?.();
  stop = null;
};

/**
 * Melhor ponto de entrada da tela, do mais ao menos específico: vídeo, ação principal do destaque, primeiro controle.
 * Abas da seção e "voltar" vêm antes no DOM, mas ninguém entra por eles.
 */
const entryPoint = (items: readonly HTMLElement[]): { el: HTMLElement; rank: number } | null => {
  const picks = [
    items.find((el) => el.tagName === 'VIDEO'),
    items.find((el) => el.matches('.billboard .sn-button--primary')),
    items.find((el) => !el.closest('.section-links, [data-tv-skip]')),
  ];
  const rank = picks.findIndex((el) => el !== undefined);
  const el = picks[rank];
  return el ? { el, rank } : null;
};

/**
 * Foca assim que houver onde, e troca por um ponto melhor enquanto o conteúdo chega (as listas vêm da API e o destaque
 * costuma ser o último). Para na primeira tecla.
 */
export const focusRoute = (key: string, revisit: boolean, focus: (el: HTMLElement) => void): void => {
  forgetRouteFocus();
  const root = view();
  if (!root) return;
  const mark = revisit ? marks.get(key) : undefined;
  let chosen: { el: HTMLElement; rank: number } | null = null;
  const attempt = (last: boolean): void => {
    if (openLayer()) {
      forgetRouteFocus();
      return;
    }
    const items = focusablesIn(root);
    const again = mark ? items[matchMark(items.map(labelOf), mark) ?? -1] : undefined;
    if (again) {
      focus(again);
      forgetRouteFocus();
      return;
    }
    if (mark && !last) return;
    const next = entryPoint(items);
    if (!next || (chosen?.el.isConnected && chosen.rank <= next.rank)) return;
    chosen = next;
    focus(next.el);
  };
  const observer = new MutationObserver(() => attempt(false));
  const timer = setTimeout(() => {
    attempt(true);
    forgetRouteFocus();
  }, WAIT_MS);
  stop = () => {
    observer.disconnect();
    clearTimeout(timer);
  };
  observer.observe(root, { childList: true, subtree: true });
  attempt(false);
};
