/**
 * Ordena o "tudo" da tela de domínio público alternando as fontes em rodadas, para nenhuma dominar as
 * primeiras posições. Entradas ausentes (uma fonte fora do ar) simplesmente não entram.
 */
export const interleaveShelves = <T>(...shelves: T[][]): T[] => {
  const out: T[] = [];
  const longest = Math.max(0, ...shelves.map((shelf) => shelf.length));
  for (let i = 0; i < longest; i++) {
    for (const shelf of shelves) {
      const item = shelf[i];
      if (item !== undefined) out.push(item);
    }
  }
  return out;
};
