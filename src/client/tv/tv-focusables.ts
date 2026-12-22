/** O que o controle remoto alcança na tela, e em que camada (diálogo, menu, barra do topo ou tela). */

const CONTROLS =
  'a[href], button, input:not([type="hidden"]), select, textarea, summary, video, [role="button"][tabindex], [role="tab"], [role="menuitem"], [role="option"][tabindex], [role="switch"], [role="slider"]';

const CHOICE_TYPES = new Set(['checkbox', 'radio']);
const KEYLESS_TYPES = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'file', 'color', 'range', 'image']);

export const isChoice = (el: Element | null): el is HTMLInputElement => el instanceof HTMLInputElement && CHOICE_TYPES.has(el.type);

/** Campo que abre o teclado da TV. */
export const isTextField = (el: Element | null): el is HTMLInputElement | HTMLTextAreaElement =>
  el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && !KEYLESS_TYPES.has(el.type));

export const isSlider = (el: Element | null): boolean =>
  el instanceof HTMLElement && (el.getAttribute('role') === 'slider' || (el instanceof HTMLInputElement && el.type === 'range'));

const isReachable = (el: HTMLElement): boolean =>
  !el.matches(':disabled') &&
  el.getClientRects().length > 0 &&
  el.checkVisibility({ visibilityProperty: true }) &&
  !el.closest('[inert], [aria-hidden="true"]');

/** A caixa de marcação nativa costuma ficar escondida: quem aparece (e recebe o anel) é o rótulo. */
export const boxOf = (el: HTMLElement): DOMRect => ((isChoice(el) && el.closest('label')) || el).getBoundingClientRect();

export const focusablesIn = (root: ParentNode): HTMLElement[] => [...root.querySelectorAll<HTMLElement>(CONTROLS)].filter(isReachable);

const lastVisible = (selector: string): HTMLElement | null =>
  [...document.querySelectorAll<HTMLElement>(selector)].filter((el) => el.getClientRects().length > 0).at(-1) ?? null;

/** Menu ou popover aberto. */
export const openMenu = (): HTMLElement | null => lastVisible('[role="menu"], .sn-popover');
export const openDialogEl = (): HTMLDialogElement | null => lastVisible('dialog[open]') as HTMLDialogElement | null;
export const openLayer = (): HTMLElement | null => openMenu() ?? openDialogEl();

/** Regiões da casca, da mais perto da tela para a mais longe: só se sai de uma quando não há mais nada nela. */
const REGIONS = ['#view', '.topbar', '.dock'];

export const regionOf = (el: Element): Element => {
  for (const selector of REGIONS) {
    const region = el.closest(selector);
    if (region) return region;
  }
  return document.body;
};

/** Quem rola na vertical em volta do elemento. */
export const scrollerOf = (el: Element): Element => {
  for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
    if (node.scrollHeight > node.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(node).overflowY)) return node;
  }
  return document.scrollingElement ?? document.documentElement;
};
