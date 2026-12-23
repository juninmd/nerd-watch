import { normalize, withinDistance } from '../app/palette-search.ts';

/**
 * "Você quis dizer": quando nenhuma fonte acha nada, o erro costuma ser de digitação ("horizonte vermlho").
 * Compara o termo com nomes que a pessoa já conhece (títulos da biblioteca, buscas recentes) e devolve os
 * parecidos. Puro e sem rede: roda com o que já está no aparelho.
 */

export const HINTS_MAX = 4;
/** Termo curto demais casa com quase tudo: abaixo disso não há sugestão. */
const MIN_QUERY = 3;

/** Edições toleradas numa palavra: nenhuma até 3 letras, uma até 6, duas acima disso. */
const wordBudget = (len: number): number => (len <= 3 ? 0 : len <= 6 ? 1 : 2);

const words = (s: string): string[] => s.split(/[^\p{L}\p{N}]+/u).filter(Boolean);

/**
 * Quanto o nome parece o termo (0 = não parece). Cada palavra do termo precisa bater com uma palavra do nome por
 * prefixo ou por poucas edições; acerto exato vale mais que aproximado. Igual ao termo não é sugestão.
 */
export const hintScore = (candidate: string, query: string): number => {
  const q = normalize(query.trim());
  const c = normalize(candidate.trim());
  if (q.length < MIN_QUERY || !c || c === q) return 0;
  const qWords = words(q);
  const cWords = words(c);
  if (qWords.length === 0 || cWords.length === 0) return 0;
  let score = 0;
  for (const qw of qWords) {
    if (cWords.some((cw) => cw === qw)) score += 3;
    else if (qw.length >= MIN_QUERY && cWords.some((cw) => cw.startsWith(qw))) score += 2;
    else if (wordBudget(qw.length) > 0 && cWords.some((cw) => withinDistance(cw, qw, wordBudget(qw.length)))) score += 1;
    else return 0;
  }
  return score;
};

/** Até `limit` nomes parecidos, melhor primeiro; repetidos (sem caixa/acento) contam uma vez. */
export const searchHints = (query: string, candidates: readonly string[], limit = HINTS_MAX): string[] => {
  const seen = new Set<string>();
  const scored: { name: string; score: number }[] = [];
  for (const name of candidates) {
    const key = normalize(name.trim());
    if (!key || seen.has(key)) continue;
    seen.add(key);
    const score = hintScore(name, query);
    if (score > 0) scored.push({ name: name.trim(), score });
  }
  return scored
    .sort((a, b) => b.score - a.score || a.name.length - b.name.length || a.name.localeCompare(b.name, 'pt-BR'))
    .slice(0, limit)
    .map((x) => x.name);
};
