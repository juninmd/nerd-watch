export type PaletteGroup = 'Títulos' | 'Canais' | 'Ações' | 'Catálogo';

export interface PaletteEntry {
  id: string;
  group: PaletteGroup;
  title: string;
  sub?: string;
  /** Atalho exibido à direita (ex.: "g t"). */
  keys?: string;
  run: () => void;
}

/** Minúsculas e sem acento: "novela" acha "Novéla", "sao" acha "São". */
export const normalize = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();

/** Damerau-Levenshtein com transposição: "alat" e "alta" ficam a uma edição, não a duas. */
export const withinDistance = (a: string, b: string, max: number): boolean => {
  if (Math.abs(a.length - b.length) > max) return false;
  let prevPrev: number[] = [];
  let prev: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row: number[] = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let best = Math.min((prev[j] ?? 0) + 1, (row[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        best = Math.min(best, (prevPrev[j - 2] ?? 0) + 1);
      }
      row[j] = best;
    }
    prevPrev = prev;
    prev = row;
  }
  return (prev[b.length] ?? Number.POSITIVE_INFINITY) <= max;
};

/**
 * Tolerância a erro de digitação: uma edição em termos de 4–6 letras, duas em termos maiores. Só vale para
 * consulta de uma palavra ("horiznte" acha "Horizonte Vermelho"); frases continuam casando por trecho exato.
 */
export const fuzzyScore = (text: string, query: string): number => {
  if (query.length < 4 || query.includes(' ')) return 0;
  const words = normalize(text).split(/[\s@_\-.:/]+/).filter(Boolean);
  const max = query.length <= 6 ? 1 : 2;
  return words.some((word) => withinDistance(word, query, max)) ? 1 : 0;
};

/** 3 = começa com o termo, 2 = uma palavra começa com ele, 1 = contém ou quase (erro de digitação); 0 = não bate. */
export const scoreText = (text: string, query: string): number => {
  const t = normalize(text);
  if (t.startsWith(query)) return 3;
  if (t.split(/[\s@_\-.:/]+/).some((w) => w.startsWith(query))) return 2;
  if (t.includes(query)) return 1;
  return fuzzyScore(text, query);
};

const GROUP_ORDER: PaletteGroup[] = ['Títulos', 'Canais', 'Ações', 'Catálogo'];
const LIMIT_PER_GROUP = 6;

/**
 * Filtra e ordena as entradas da paleta. Sem consulta: só ações (atalhos úteis, sem despejar a biblioteca inteira).
 * Com consulta: melhor pontuação primeiro dentro de cada grupo, grupos na ordem fixa, no máximo 6 por grupo.
 */
export const filterEntries = (entries: PaletteEntry[], rawQuery: string): PaletteEntry[] => {
  const query = normalize(rawQuery.trim());
  if (!query) return entries.filter((e) => e.group === 'Ações');

  const scored = entries
    .map((e) => ({ e, score: Math.max(scoreText(e.title, query), e.sub ? scoreText(e.sub, query) - 1 : 0) }))
    .filter((x) => x.score > 0 || x.e.group === 'Catálogo');
  return GROUP_ORDER.flatMap((g) =>
    scored
      .filter((x) => x.e.group === g)
      .sort((a, b) => b.score - a.score)
      .slice(0, LIMIT_PER_GROUP)
      .map((x) => x.e),
  );
};
