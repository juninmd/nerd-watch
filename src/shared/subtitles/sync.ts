/**
 * Sincronia automática entre duas legendas do mesmo vídeo: compara quando cada fala começa e acha o deslocamento
 * que mais faz as duas coincidirem. Sem áudio e sem dependência: serve quando existe uma legenda de referência já
 * sincronizada (a do próprio stream, ou outro idioma do mesmo release).
 */

/** Janela de busca: mais que um minuto de erro não é ajuste fino, é legenda de outro corte. */
const WINDOW_MS = 60_000;
/** Largura do balde do histograma. Falas de idiomas diferentes raramente começam no mesmo milissegundo. */
const BIN_MS = 250;
/** Mínimo de falas que precisam concordar, e fração das falas da menor legenda. */
const MIN_VOTES = 8;
const MIN_SHARE = 0.25;
/** O pico vencedor tem que ser pelo menos 2x o melhor pico distante: senão há dois "alinhamentos" e nenhum é confiável. */
const MIN_DOMINANCE = 2;

/** Início de cada fala, em milissegundos, ordenado. Lê WebVTT e SRT (`-->` com vírgula ou ponto). */
export const cueStarts = (text: string): number[] => {
  const starts: number[] = [];
  const re = /(?:(\d{1,2}):)?(\d{1,2}):(\d{2})[.,](\d{1,3})\s*-->/g;
  for (const m of text.matchAll(re)) {
    const ms = Number((m[4] ?? '0').padEnd(3, '0'));
    starts.push((Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3])) * 1000 + ms);
  }
  return starts.sort((a, b) => a - b);
};

export interface SyncEstimate {
  /** Deslocamento a aplicar na legenda alvo, em ms (positivo atrasa), arredondado a 100 ms. */
  offsetMs: number;
  /** Quantas falas concordam com ele. */
  votes: number;
}

/** Deslocamento que alinha `target` com `reference`, ou `null` quando não há concordância clara. */
export const estimateOffset = (reference: number[], target: number[]): SyncEstimate | null => {
  const smaller = Math.min(reference.length, target.length);
  if (smaller < MIN_VOTES) return null;

  const diffs: number[] = [];
  const bins = new Map<number, number>();
  let lo = 0;
  for (const t of target) {
    // `reference` é ordenado: o início da janela só anda para frente enquanto `t` cresce.
    while (lo < reference.length && (reference[lo] as number) < t - WINDOW_MS) lo++;
    for (let i = lo; i < reference.length && (reference[i] as number) <= t + WINDOW_MS; i++) {
      const d = (reference[i] as number) - t;
      diffs.push(d);
      const bin = Math.round(d / BIN_MS);
      bins.set(bin, (bins.get(bin) ?? 0) + 1);
    }
  }

  // Soma o balde com os vizinhos: uma fala que cai na fronteira entre dois baldes não pode perder o voto.
  const score = (bin: number): number => (bins.get(bin - 1) ?? 0) + (bins.get(bin) ?? 0) + (bins.get(bin + 1) ?? 0);
  let best = 0;
  let bestScore = 0;
  for (const bin of bins.keys()) {
    const s = score(bin);
    if (s > bestScore || (s === bestScore && Math.abs(bin) < Math.abs(best))) {
      best = bin;
      bestScore = s;
    }
  }
  if (bestScore < MIN_VOTES || bestScore < MIN_SHARE * smaller) return null;

  let rival = 0;
  for (const bin of bins.keys()) if (Math.abs(bin - best) > 3) rival = Math.max(rival, score(bin));
  if (bestScore < MIN_DOMINANCE * rival) return null;

  // Mediana das diferenças perto do pico: mais fina que o centro do balde e imune a falas soltas.
  const near = diffs.filter((d) => Math.abs(d - best * BIN_MS) <= BIN_MS * 1.5).sort((a, b) => a - b);
  const median = near[Math.floor(near.length / 2)] as number;
  return { offsetMs: Math.round(median / 100) * 100, votes: bestScore };
};
