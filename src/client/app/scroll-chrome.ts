/** A partir de quanto de rolagem a barra superior ganha fundo sólido e sombra. */
export const SCROLL_CHROME_AT = 16;

export const isScrolled = (scrollY: number): boolean => scrollY >= SCROLL_CHROME_AT;

/**
 * Liga a classe `is-scrolled` no <body> para a barra superior reagir à rolagem. Mexer em classe (e não em estado
 * React) evita re-renderizar a tela inteira a cada quadro de rolagem.
 */
export const installScrollChrome = (): (() => void) => {
  if (typeof window === 'undefined') return () => {};
  let frame = 0;

  const apply = (): void => {
    frame = 0;
    document.body.classList.toggle('is-scrolled', isScrolled(window.scrollY));
  };

  const onScroll = (): void => {
    if (!frame) frame = requestAnimationFrame(apply);
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  apply();
  return () => {
    window.removeEventListener('scroll', onScroll);
    if (frame) cancelAnimationFrame(frame);
    document.body.classList.remove('is-scrolled');
  };
};
