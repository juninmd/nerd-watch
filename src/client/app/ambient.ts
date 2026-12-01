import { posterCssUrl } from '../ui/poster-css.ts';

/** Valor de `--ambient-img`: a arte do título em foco, ou `none` quando não há. Sem DOM, testável direto. */
export const ambientValue = (url: string | null | undefined): string => (url ? posterCssUrl(url) : 'none');

/**
 * Fundo da página: a arte do destaque ou da ficha aberta, desfocada atrás de tudo (glass.css lê a variável).
 * Quem chama limpa ao sair (`setAmbient(null)`), senão a arte de uma tela vazaria para a próxima.
 */
export const setAmbient = (url: string | null | undefined, root: HTMLElement = document.documentElement): void => {
  root.style.setProperty('--ambient-img', ambientValue(url));
};
