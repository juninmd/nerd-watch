/** O que a imagem do logo diz sobre si: a cor dominante e onde o desenho começa e termina. */
export interface LogoShape {
  /** `dark`/`light` = quase todo o desenho é preto ou branco, e some em fundo da mesma cor. */
  tone: 'dark' | 'light' | 'color';
  /** Caixa do desenho, de 0 a 1: as imagens têm sobra transparente que desalinha o logo do texto. */
  box: { left: number; top: number; right: number; bottom: number };
}

/** Abaixo disso é sombra ou borda suavizada, que não conta para a cor. */
const SOLID = 200;
/** Fração do desenho que precisa ser clara ou escura para valer como uma cor só. */
const MOST = 0.9;

/** Lê pixels RGBA; `null` quando a imagem é toda transparente. */
export const logoShape = (rgba: ArrayLike<number>, width: number, height: number): LogoShape | null => {
  let [solid, dark, light] = [0, 0, 0];
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if ((rgba[i + 3] ?? 0) < SOLID) continue;
      const [r, g, b] = [rgba[i] ?? 0, rgba[i + 1] ?? 0, rgba[i + 2] ?? 0];
      solid++;
      if (Math.max(r, g, b) < 70) dark++;
      if (Math.min(r, g, b) > 185) light++;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  if (solid === 0) return null;
  return {
    tone: dark / solid >= MOST ? 'dark' : light / solid >= MOST ? 'light' : 'color',
    box: { left: left / width, top: top / height, right: (right + 1) / width, bottom: (bottom + 1) / height },
  };
};
