/** Posição e inclinação do cartão sob o ponteiro. Puro: recebe o retângulo e as coordenadas, devolve CSS vars. */
export interface PointerGlow {
  /** Percentual da largura (0–100), para o brilho radial. */
  mx: number;
  /** Percentual da altura (0–100). */
  my: number;
  /** Inclinação em graus, no eixo X (positivo = topo para trás). */
  rx: number;
  /** Inclinação em graus, no eixo Y. */
  ry: number;
}

const clamp = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));
/** Uma casa decimal e sem `-0`: o valor vai para CSS e comparação de teste. */
const round1 = (n: number): number => {
  const v = Math.round(n * 10) / 10;
  return Object.is(v, -0) ? 0 : v;
};

/**
 * Converte o ponteiro no espaço do cartão em brilho e inclinação. Fora do retângulo o valor satura nas bordas,
 * então o efeito nunca "estala" quando o ponteiro sai por cima de um filho.
 */
export const pointerGlow = (
  rect: { left: number; top: number; width: number; height: number },
  x: number,
  y: number,
  maxTilt = 6,
): PointerGlow => {
  const px = rect.width > 0 ? clamp((x - rect.left) / rect.width, 0, 1) : 0.5;
  const py = rect.height > 0 ? clamp((y - rect.top) / rect.height, 0, 1) : 0.5;
  const cx = px * 2 - 1;
  const cy = py * 2 - 1;
  return {
    mx: round1(px * 100),
    my: round1(py * 100),
    rx: round1(-cy * maxTilt),
    ry: round1(cx * maxTilt),
  };
};
