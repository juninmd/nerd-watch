import { describe, expect, test } from 'bun:test';
import { cueStarts, estimateOffset } from '../../src/shared/subtitles/sync.ts';

/** Gera falas pseudo-aleatórias (determinísticas) com intervalos de 2 a 9 s, como numa legenda de filme. */
const speech = (count: number, seed = 7): number[] => {
  let x = seed;
  const rnd = () => {
    x = (x * 1103515245 + 12345) & 0x7fffffff;
    return x / 0x7fffffff;
  };
  const out: number[] = [];
  let t = 30_000;
  for (let i = 0; i < count; i++) {
    t += 2000 + Math.floor(rnd() * 7000);
    out.push(t);
  }
  return out;
};

describe('cueStarts', () => {
  test('lê WebVTT e SRT, com ou sem horas', () => {
    expect(cueStarts('WEBVTT\n\n00:01.500 --> 00:03.000\na\n\n01:00:02.250 --> 01:00:04.000\nb')).toEqual([1500, 3_602_250]);
    expect(cueStarts('1\n00:00:05,040 --> 00:00:06,000\nx')).toEqual([5040]);
  });
  test('devolve em ordem e ignora texto sem tempos', () => {
    expect(cueStarts('nada aqui')).toEqual([]);
    expect(cueStarts('00:09.000 --> 00:10.000\n\n00:01.000 --> 00:02.000')).toEqual([1000, 9000]);
  });
});

describe('estimateOffset: acha o atraso de uma legenda dessincronizada', () => {
  const reference = speech(400);

  test('legenda 2,3 s atrasada pede −2,3 s', () => {
    const late = reference.map((t) => t + 2300);
    expect(estimateOffset(reference, late)?.offsetMs).toBe(-2300);
  });

  test('legenda adiantada pede deslocamento positivo', () => {
    const early = reference.map((t) => t - 4100);
    expect(estimateOffset(reference, early)?.offsetMs).toBe(4100);
  });

  test('aguenta falas a mais, falas faltando e tremor de 150 ms (outro idioma, outra quebra)', () => {
    const other = reference
      .filter((_, i) => i % 5 !== 0)
      .map((t, i) => t + 1800 + ((i * 37) % 300) - 150);
    const extra = [...other, ...speech(60, 99)].sort((a, b) => a - b);
    const found = estimateOffset(reference, extra);
    expect(found).not.toBeNull();
    expect(Math.abs((found?.offsetMs ?? 0) + 1800)).toBeLessThanOrEqual(200);
  });

  test('legendas sem relação não alinham (melhor recusar do que piorar)', () => {
    expect(estimateOffset(reference, speech(400, 12345))).toBeNull();
  });

  test('poucas falas não bastam', () => {
    expect(estimateOffset(reference.slice(0, 5), reference.slice(0, 5))).toBeNull();
    expect(estimateOffset([], reference)).toBeNull();
  });

  test('já alinhadas dão zero', () => {
    expect(estimateOffset(reference, reference)?.offsetMs).toBe(0);
  });

  test('deslocamento além de um minuto fica fora da janela', () => {
    expect(estimateOffset(reference, reference.map((t) => t + 90_000))).toBeNull();
  });
});
