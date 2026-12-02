/**
 * Devolve o foco a quem abriu o diálogo. Com o `<dialog>` modal ainda no DOM a página atrás está `inert` e
 * `focus()` falha em silêncio, então tenta de novo no próximo quadro, já com o diálogo desmontado.
 */
export interface FocusTarget {
  isConnected: boolean;
  focus(): void;
}

export const restoreFocus = (
  opener: FocusTarget | null,
  isFocused: (el: FocusTarget) => boolean,
  schedule: (fn: () => void) => void,
): void => {
  if (!opener?.isConnected) return;
  opener.focus();
  if (!isFocused(opener)) schedule(() => opener.isConnected && opener.focus());
};
