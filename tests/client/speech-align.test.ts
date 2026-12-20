import { describe, expect, test } from 'bun:test';
import { type CueSpan, cueSpans, estimateSpeechOffset, FRAME_MS, MIN_FRAMES, settleOffset } from '../../src/client/player/speech-align.ts';

/**
 * Sincronia pela fala. O áudio aqui é sintético mas imita o real: voz com pausas dentro da fala, ruído de fundo
 * e trechos de música alta sem legenda. Se o alinhamento só funcionasse com áudio limpo, não serviria a filme.
 */

/** PRNG determinístico: o teste não pode passar ou falhar por sorte. */
const rng = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 2 ** 32;
};

/** Diálogo de `minutes` minutos: falas de 1 a 4 s com pausas de 0,5 a 6 s. */
const dialogue = (minutes: number, rand: () => number): CueSpan[] => {
  const spans: CueSpan[] = [];
  let t = 2_000;
  while (t < minutes * 60_000) {
    const start = t + 500 + rand() * 5_500;
    const end = start + 1_000 + rand() * 3_000;
    spans.push({ start: Math.round(start), end: Math.round(end) });
    t = end;
  }
  return spans;
};

/**
 * Energia por quadro do vídeo em que a fala real acontece `trueOffsetMs` depois da legenda.
 * Só os quadros entre `fromMs` e `toMs` foram "ouvidos" (o resto do vídeo não tocou).
 */
const audio = (spans: CueSpan[], trueOffsetMs: number, fromMs: number, toMs: number, rand: () => number, music = true): Map<number, number> => {
  const energy = new Map<number, number>();
  const speaking = (t: number) => spans.some((s) => t >= s.start + trueOffsetMs && t < s.end + trueOffsetMs);
  // Música alta em blocos de ~8 s a cada ~40 s, sem legenda: é o que mais engana um detector por energia.
  const musicAt = (t: number) => music && t % 40_000 > 30_000 && t % 40_000 < 38_000;
  for (let f = Math.floor(fromMs / FRAME_MS); f < Math.floor(toMs / FRAME_MS); f++) {
    const t = f * FRAME_MS;
    let e = 0.02 + rand() * 0.03;
    if (speaking(t) && rand() < 0.75) e += 0.4 + rand() * 0.6;
    if (musicAt(t)) e += 0.3 + rand() * 0.4;
    energy.set(f, e);
  }
  return energy;
};

describe('cueSpans', () => {
  test('lê início e fim de WebVTT e SRT, inclusive com horas', () => {
    const vtt = 'WEBVTT\n\n00:00:01.500 --> 00:00:03.000\nOi\n\n01:02:03,004 --> 01:02:05,000\nTchau\n';
    expect(cueSpans(vtt)).toEqual([
      { start: 1_500, end: 3_000 },
      { start: 3_723_004, end: 3_725_000 },
    ]);
  });

  test('cue com fim antes do início é descartado (arquivo quebrado não pode puxar a sincronia)', () => {
    expect(cueSpans('00:00:05.000 --> 00:00:04.000\nx')).toEqual([]);
  });
});

describe('estimateSpeechOffset', () => {
  test.each([0, 1_300, -2_400, 7_800, -15_000])('acha a legenda %d ms fora da fala, com música e ruído', (trueOffset) => {
    const rand = rng(42 + Math.abs(trueOffset));
    const spans = dialogue(10, rand);
    const energy = audio(spans, trueOffset, 120_000, 300_000, rand);
    const found = estimateSpeechOffset(spans, energy);
    expect(found).not.toBeNull();
    expect(Math.abs((found?.offsetMs ?? 0) - trueOffset)).toBeLessThanOrEqual(200);
  });

  test('o volume do vídeo não muda o resultado (só a forma da energia importa)', () => {
    const rand = rng(7);
    const spans = dialogue(6, rand);
    const loud = audio(spans, 2_000, 30_000, 200_000, rng(9));
    const quiet = new Map([...loud].map(([f, e]) => [f, e * 0.05]));
    expect(estimateSpeechOffset(spans, quiet)?.offsetMs).toBe(estimateSpeechOffset(spans, loud)?.offsetMs as number);
  });

  test('áudio sem relação com a legenda não vira palpite (melhor não mexer do que mexer errado)', () => {
    const rand = rng(3);
    const spans = dialogue(8, rand);
    // Fala de outro filme: outro diálogo, mesma duração.
    const other = audio(dialogue(8, rng(99)), 0, 60_000, 300_000, rand);
    expect(estimateSpeechOffset(spans, other)).toBeNull();
  });

  test('vídeo mudo ou fonte que não entrega amostras: nada a alinhar', () => {
    const spans = dialogue(5, rng(1));
    const silent = new Map<number, number>();
    for (let f = 0; f < MIN_FRAMES * 2; f++) silent.set(f, 0);
    expect(estimateSpeechOffset(spans, silent)).toBeNull();
  });

  test('pouco áudio ouvido ainda não decide', () => {
    const rand = rng(5);
    const spans = dialogue(5, rand);
    const short = audio(spans, 1_000, 10_000, 10_000 + (MIN_FRAMES - 1) * FRAME_MS, rand);
    expect(estimateSpeechOffset(spans, short)).toBeNull();
  });

  test('trecho ouvido sem falas suficientes (abertura instrumental) não decide', () => {
    const spans: CueSpan[] = [{ start: 600_000, end: 602_000 }];
    const energy = audio([{ start: 0, end: 1 }], 0, 0, 120_000, rng(2));
    expect(estimateSpeechOffset(spans, energy)).toBeNull();
  });

  test('legenda vazia não quebra', () => {
    expect(estimateSpeechOffset([], audio([], 0, 0, 120_000, rng(4)))).toBeNull();
  });

  test('quadros com valor inválido são ignorados, não contaminam a média', () => {
    const rand = rng(11);
    const spans = dialogue(6, rand);
    const energy = audio(spans, 3_000, 20_000, 200_000, rand);
    energy.set(1, Number.NaN);
    energy.set(2, -5);
    expect(Math.abs((estimateSpeechOffset(spans, energy)?.offsetMs ?? 0) - 3_000)).toBeLessThanOrEqual(200);
  });
});

describe('legenda de outro vídeo', () => {
  test('em 20 vídeos, nunca vira ajuste: dois palpites seguidos não concordam', () => {
    let applied = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const rand = rng(seed * 31);
      const spans = dialogue(8, rand);
      const other = dialogue(8, rng(seed * 57));
      const first = estimateSpeechOffset(spans, audio(other, 0, 60_000, 180_000, rng(seed)));
      const second = estimateSpeechOffset(spans, audio(other, 0, 60_000, 195_000, rng(seed)));
      if (first && second && settleOffset(first.offsetMs, second.offsetMs) !== null) applied++;
    }
    expect(applied).toBe(0);
  });
});

describe('settleOffset', () => {
  test('dois palpites que concordam viram decisão; o primeiro sozinho, não', () => {
    expect(settleOffset(null, 1_200)).toBeNull();
    expect(settleOffset(1_200, 1_300)).toBe(1_300);
    expect(settleOffset(1_200, 2_000)).toBeNull();
  });
});
