import { describe, expect, test } from 'bun:test';
import { activeSegment, autoSkipTarget, creditsStart } from '../../src/client/player/skip-segments.ts';

const LIST = [
  { kind: 'intro' as const, start: 30, end: 120 },
  { kind: 'credits' as const, start: 1380, end: 1440 },
];

describe('trechos de pular no player', () => {
  test('botão aparece dentro do trecho e some no último segundo', () => {
    expect(activeSegment(LIST, 29)).toBeNull();
    expect(activeSegment(LIST, 30)?.kind).toBe('intro');
    expect(activeSegment(LIST, 118.9)?.kind).toBe('intro');
    expect(activeSegment(LIST, 119.5)).toBeNull();
  });

  test('créditos finais iniciam a contagem; créditos no começo do vídeo não', () => {
    expect(creditsStart(LIST, 1440)).toBe(1380);
    expect(creditsStart([{ kind: 'credits', start: 10, end: 60 }], 1440)).toBeNull();
    expect(creditsStart([], 1440)).toBeNull();
  });
});

describe('pular sozinho', () => {
  test('pula a abertura só quando o tempo cai no começo do trecho', () => {
    expect(autoSkipTarget(LIST, 30.5, new Set())).toEqual({ index: 0, to: 120 });
    expect(autoSkipTarget(LIST, 60, new Set())).toBeNull();
    expect(autoSkipTarget(LIST, 29, new Set())).toBeNull();
  });

  test('não arrasta de novo quem voltou a barra para dentro do trecho', () => {
    expect(autoSkipTarget(LIST, 31, new Set([0]))).toBeNull();
  });

  test('créditos nunca pulam sozinhos (o cartão "A seguir" cuida deles)', () => {
    expect(autoSkipTarget(LIST, 1381, new Set())).toBeNull();
  });
});
