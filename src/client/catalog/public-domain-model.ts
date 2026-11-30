/**
 * Ordena o "tudo" da tela de domínio público alternando Archive e Commons, para nenhuma fonte dominar
 * as primeiras posições. Entradas ausentes (uma fonte fora do ar) simplesmente não entram.
 */
export const interleaveShelf = <T>(archive: T[], commons: T[]): T[] => {
  const out: T[] = [];
  for (let i = 0; i < Math.max(archive.length, commons.length); i++) {
    const a = archive[i];
    const c = commons[i];
    if (a !== undefined) out.push(a);
    if (c !== undefined) out.push(c);
  }
  return out;
};
