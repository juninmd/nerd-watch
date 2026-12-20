/**
 * Sincronia da legenda pela fala: compara os trechos em que a legenda mostra texto com os trechos em que o
 * áudio tem voz, e acha o deslocamento que mais faz os dois coincidirem. Puro: recebe a energia do áudio por
 * quadro (medida pelo player enquanto o vídeo toca) e os tempos dos cues; não toca em DOM nem em Web Audio.
 *
 * Por que energia e não reconhecimento de fala: roda no aparelho, sem serviço pago e sem modelo baixado, e o que
 * a sincronia precisa saber é só "tem gente falando agora?", não o que foi dito.
 */

/** Largura de cada quadro de áudio, em ms. Fala dura centenas de ms; mais fino só gasta memória. */
export const FRAME_MS = 100;
/** Maior deslocamento procurado. Legenda de outro release costuma errar por poucos segundos; mais que isso é outro corte. */
export const MAX_SHIFT_MS = 30_000;
/** Áudio mínimo ouvido antes de arriscar um palpite (60 s de vídeo). */
export const MIN_FRAMES = 600;
/** Falas mínimas da legenda dentro do trecho ouvido. */
export const MIN_CUES = 12;
/** Correlação mínima do melhor deslocamento (z-score médio): abaixo disso, voz e legenda não conversam. */
const MIN_SCORE = 0.12;
/** O melhor tem que ganhar do melhor rival (a mais de 1,5 s) por esta margem: senão há dois alinhamentos possíveis. */
const MIN_MARGIN = 0.05;
const RIVAL_GAP_MS = 1_500;

export interface CueSpan {
  start: number;
  end: number;
}

/** Início e fim de cada fala, em ms, ordenados pelo início. Lê WebVTT e SRT. */
export const cueSpans = (text: string): CueSpan[] => {
  const spans: CueSpan[] = [];
  const t = '(?:(\\d{1,2}):)?(\\d{1,2}):(\\d{2})[.,](\\d{1,3})';
  const re = new RegExp(`${t}\\s*-->\\s*${t}`, 'g');
  const ms = (h: string | undefined, m: string, s: string, f: string): number =>
    (Number(h ?? 0) * 3600 + Number(m) * 60 + Number(s)) * 1000 + Number(f.padEnd(3, '0'));
  for (const m of text.matchAll(re)) {
    const start = ms(m[1], m[2] as string, m[3] as string, m[4] as string);
    const end = ms(m[5], m[6] as string, m[7] as string, m[8] as string);
    if (end > start) spans.push({ start, end });
  }
  return spans.sort((a, b) => a.start - b.start);
};

export interface SpeechEstimate {
  /** Deslocamento a aplicar na legenda, em ms (positivo atrasa), múltiplo de FRAME_MS. */
  offsetMs: number;
  /** Correlação do melhor deslocamento, de 0 a 1 (quanto a voz cai dentro das falas). */
  score: number;
  /** Quanto o melhor ganhou do melhor rival distante. */
  margin: number;
}

/** Meia janela da linha de base local, em quadros (±3 s). Mais curta que uma cena de música, mais longa que uma fala. */
const BASELINE_HALF = 30;
const BASELINE_STEP = 5;
/** Passo da busca grossa, em quadros: o pico de alinhamento tem a largura de uma fala (1 s ou mais). */
const COARSE_STEP = 5;

/**
 * Energia por quadro → quanto cada quadro está acima do próprio entorno, em z-score.
 *
 * Log porque volume é percepção em escala logarítmica. A mediana dos ±3 s em volta vira a linha de base: música
 * ou ruído que dura a cena inteira sobe a base junto e some, e o que sobra são os picos curtos, que é como fala se
 * parece. O z-score no fim tira o volume do vídeo da conta: só a forma importa.
 */
const normalize = (energy: ReadonlyMap<number, number>): { frames: number[]; z: number[] } => {
  const frames = [...energy.keys()].filter((f) => {
    const v = energy.get(f) as number;
    return Number.isFinite(v) && v >= 0;
  });
  frames.sort((a, b) => a - b);
  const logs = frames.map((f) => Math.log10((energy.get(f) as number) + 1e-6));
  // A base muda devagar: calculada a cada BASELINE_STEP quadros e reaproveitada pelos vizinhos (5x menos ordenações).
  const baseAt = new Map<number, number>();
  const baseline = (i: number): number => {
    const anchor = Math.round(i / BASELINE_STEP) * BASELINE_STEP;
    let b = baseAt.get(anchor);
    if (b === undefined) {
      const window = logs.slice(Math.max(0, anchor - BASELINE_HALF), anchor + BASELINE_HALF + 1).sort((x, y) => x - y);
      b = window[Math.floor(window.length / 2)] as number;
      baseAt.set(anchor, b);
    }
    return b;
  };
  const local = logs.map((v, i) => v - baseline(i));
  const n = local.length;
  const mean = local.reduce((a, b) => a + b, 0) / Math.max(1, n);
  const sd = Math.sqrt(local.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, n));
  // Áudio liso (mudo, ou fonte que não entrega amostras): nada a comparar.
  if (sd < 1e-3) return { frames: [], z: [] };
  return { frames, z: local.map((v) => Math.max(-2.5, Math.min(2.5, (v - mean) / sd))) };
};

/**
 * Melhor deslocamento entre a voz ouvida e a legenda, ou null quando não há evidência clara.
 * `energy`: quadro (índice de FRAME_MS no tempo do vídeo) → energia média na faixa de voz.
 */
export const estimateSpeechOffset = (spans: readonly CueSpan[], energy: ReadonlyMap<number, number>): SpeechEstimate | null => {
  const { frames, z } = normalize(energy);
  if (frames.length < MIN_FRAMES || spans.length === 0) return null;

  const first = Math.min(...frames);
  const last = Math.max(...frames);
  const maxShift = Math.round(MAX_SHIFT_MS / FRAME_MS);
  // A legenda só conta onde foi ouvida: falas fora do trecho (± a janela) não votam.
  const heard = spans.filter((s) => s.end / FRAME_MS >= first - maxShift && s.start / FRAME_MS <= last + maxShift);
  const inside = spans.filter((s) => s.end / FRAME_MS >= first && s.start / FRAME_MS <= last).length;
  if (inside < MIN_CUES) return null;

  // Mapa de fala da legenda em quadros, coberto da janela inteira: +1 com texto na tela, -1 sem.
  const base = first - maxShift;
  const length = last - first + 2 * maxShift + 1;
  const cue = new Int8Array(length).fill(-1);
  for (const s of heard) {
    const from = Math.max(0, Math.floor(s.start / FRAME_MS) - base);
    const to = Math.min(length - 1, Math.ceil(s.end / FRAME_MS) - 1 - base);
    for (let i = from; i <= to; i++) cue[i] = 1;
  }

  const peakOf = (from: number, to: number) => bestShift(frames, z, from, to, cue, base, maxShift);
  const all = peakOf(0, frames.length);
  if (!all || all.score < MIN_SCORE || all.margin < MIN_MARGIN) return null;
  // Prova cruzada: as duas metades do que foi ouvido, cada uma sozinha, têm que apontar o mesmo lugar. Um alinhamento
  // real se repete; o pico de uma legenda de outro vídeo é coincidência e muda de metade para metade.
  const half = Math.floor(frames.length / 2);
  const tolerance = Math.round(300 / FRAME_MS);
  for (const part of [peakOf(0, half), peakOf(half, frames.length)]) {
    if (!part || Math.abs(part.k - all.k) > tolerance) return null;
  }
  return { offsetMs: (all.k - maxShift) * FRAME_MS, score: all.score, margin: all.margin };
};

/** Melhor deslocamento (índice `k`, com `k - maxShift` quadros) para os quadros `from`..`to` (exclusivo). */
const bestShift = (
  frames: readonly number[],
  z: readonly number[],
  from: number,
  to: number,
  cue: Int8Array,
  base: number,
  maxShift: number,
): { k: number; score: number; margin: number } | null => {
  const count = to - from;
  if (count <= 0) return null;
  // score(k): a legenda deslocada de (k - maxShift) quadros cobre o quadro f se o cue original cobria f - d.
  const score = (k: number): number => {
    const d = k - maxShift;
    let sum = 0;
    for (let i = from; i < to; i++) sum += (z[i] as number) * (cue[(frames[i] as number) - d - base] as number);
    return sum / count;
  };
  // Busca grossa (passo de 0,5 s) e depois fina em volta do melhor: ~4x menos conta que testar todos os 100 ms.
  const scores = new Float64Array(2 * maxShift + 1).fill(Number.NEGATIVE_INFINITY);
  for (let k = 0; k < scores.length; k += COARSE_STEP) scores[k] = score(k);
  let coarse = 0;
  for (let k = 0; k < scores.length; k += COARSE_STEP) if ((scores[k] as number) > (scores[coarse] as number)) coarse = k;
  for (let k = Math.max(0, coarse - COARSE_STEP); k <= Math.min(scores.length - 1, coarse + COARSE_STEP); k++) {
    if (scores[k] === Number.NEGATIVE_INFINITY) scores[k] = score(k);
  }
  let best = coarse;
  for (let k = Math.max(0, coarse - COARSE_STEP); k <= Math.min(scores.length - 1, coarse + COARSE_STEP); k++) {
    const s = scores[k] as number;
    const b = scores[best] as number;
    // Empate fica com o menor deslocamento: na dúvida, mexer menos.
    if (s > b || (s === b && Math.abs(k - maxShift) < Math.abs(best - maxShift))) best = k;
  }
  const gap = Math.round(RIVAL_GAP_MS / FRAME_MS);
  let rival = Number.NEGATIVE_INFINITY;
  for (let k = 0; k < scores.length; k++) if (Math.abs(k - best) > gap) rival = Math.max(rival, scores[k] as number);
  return { k: best, score: scores[best] as number, margin: (scores[best] as number) - rival };
};

/**
 * Dois palpites seguidos que concordam (até 300 ms) viram decisão: um palpite só pode ser sorte de uma cena.
 * Devolve o deslocamento a aplicar, ou null para continuar ouvindo.
 */
export const settleOffset = (previous: number | null, next: number): number | null =>
  previous !== null && Math.abs(previous - next) <= 300 ? next : null;
