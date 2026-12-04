/** A partir de quanto de rolagem a barra superior ganha fundo sólido e sombra. */
export const SCROLL_CHROME_AT = 16;

export const isScrolled = (scrollY: number): boolean => scrollY >= SCROLL_CHROME_AT;

/**
 * Marca `data-scrolled` no <body> para a barra superior reagir à rolagem. Mexer em atributo (e não em estado
 * React) evita re-renderizar a tela inteira a cada quadro de rolagem.
 */
export const installScrollChrome = (): (() => void) => {
  if (typeof window === 'undefined') return () => {};
  let frame = 0;
  const header = document.querySelector<HTMLElement>('.topbar');
  const root = document.documentElement;
  const syncHeader = () => {
    if (header) root.style.setProperty('--nw-header-height', `${header.offsetHeight}px`);
  };
  const observer = new ResizeObserver(syncHeader);
  if (header) observer.observe(header);
  syncHeader();

  const apply = (): void => {
    frame = 0;
    document.body.dataset.scrolled = String(isScrolled(window.scrollY));
  };

  const onScroll = (): void => {
    if (!frame) frame = requestAnimationFrame(apply);
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  apply();
  return () => {
    window.removeEventListener('scroll', onScroll);
    if (frame) cancelAnimationFrame(frame);
    observer.disconnect();
    root.style.removeProperty('--nw-header-height');
    delete document.body.dataset.scrolled;
  };
};
