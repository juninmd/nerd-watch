import { describe, expect, test } from 'bun:test';
import { type CueSpan, FRAME_MS, MIN_FRAMES } from '../../src/client/player/speech-align.ts';
import { createSpeechSync, MAX_FRAMES, type SpeechSource, speechStatusText } from '../../src/client/player/speech-sync.ts';

/**
 * Ciclo da sincronia pela fala: quando ouve, quando decide, e principalmente quando NÃO mexe (ajuste manual,
 * fonte bloqueada, legenda de outro corte). Mexer errado na legenda é pior do que não mexer.
 */

const fakeSource = (frames = 0, blocked: 'browser' | 'source' | null = null) => {
  let size = frames;
  let running = false;
  let cleared = 0;
  const source: SpeechSource = {
    start: () => {
      running = true;
    },
    stop: () => {
      running = false;
    },
    clear: () => {
      cleared++;
      size = 0;
    },
    frames: () => new Map(Array.from({ length: size }, (_, i) => [i, 1])),
    blocked: () => blocked,
  };
  return {
    source,
    hear: (n: number) => {
      size += n;
    },
    running: () => running,
    cleared: () => cleared,
  };
};

const SPANS: CueSpan[] = [{ start: 1_000, end: 2_000 }];

/** Um palpite depois de mais áudio ouvido (o vídeo tocando entre um palpite e outro). */
const tick = (s: { sync: { check(): void }; src: { hear(n: number): void } }) => {
  s.src.hear(150);
  s.sync.check();
};

const setup = (answers: Array<number | null>, frames = MIN_FRAMES, blocked: 'browser' | 'source' | null = null) => {
  const src = fakeSource(frames, blocked);
  const applied: number[] = [];
  let calls = 0;
  const sync = createSpeechSync({
    source: src.source,
    onSync: (ms) => applied.push(ms),
    onChange: () => undefined,
    estimate: () => {
      const a = answers[Math.min(calls++, answers.length - 1)];
      return a === null || a === undefined ? null : { offsetMs: a, score: 0.4, margin: 0.2 };
    },
    setTimer: () => 1,
    clearTimer: () => undefined,
  });
  return { sync, src, applied };
};

describe('createSpeechSync', () => {
  test('só aplica depois de dois palpites que concordam, e então para de ouvir', () => {
    const s = setup([1_200, 1_300]);
    const { sync, src, applied } = s;
    sync.setCues(SPANS);
    expect(src.running()).toBe(true);
    tick(s);
    expect(applied).toEqual([]);
    tick(s);
    expect(applied).toEqual([1_300]);
    expect(src.running()).toBe(false);
    expect(sync.status()).toEqual({ kind: 'synced', offsetMs: 1_300 });
  });

  test('palpites que discordam ou somem recomeçam a contagem', () => {
    const s = setup([1_200, 5_000, null, 800, 900]);
    const { sync, applied } = s;
    sync.setCues(SPANS);
    for (let i = 0; i < 4; i++) tick(s);
    expect(applied).toEqual([]);
    tick(s);
    expect(applied).toEqual([900]);
  });

  test('não palpita antes do mínimo de áudio ouvido', () => {
    const { sync, src, applied } = setup([1_000], MIN_FRAMES - 1);
    sync.setCues(SPANS);
    sync.check();
    sync.check();
    expect(applied).toEqual([]);
    expect(sync.status()).toEqual({ kind: 'listening', heardMs: (MIN_FRAMES - 1) * FRAME_MS });
    src.hear(1);
    sync.check();
    src.hear(1);
    sync.check();
    expect(applied).toEqual([1_000]);
  });

  test('ajuste manual vence: depois dele nada é aplicado neste vídeo', () => {
    const { sync, src, applied } = setup([700]);
    sync.setCues(SPANS);
    sync.userAdjusted();
    sync.check();
    sync.check();
    expect(applied).toEqual([]);
    expect(src.running()).toBe(false);
    expect(sync.status().kind).toBe('manual');
  });

  test('vídeo novo esquece o áudio e o ajuste manual do anterior', () => {
    const { sync, src } = setup([700]);
    sync.setCues(SPANS);
    sync.userAdjusted();
    sync.reset();
    expect(src.cleared()).toBe(1);
    expect(sync.status().kind).toBe('idle');
    sync.setCues(SPANS);
    expect(src.running()).toBe(true);
  });

  test('sem legenda na tela não ouve nada', () => {
    const { sync, src } = setup([700]);
    sync.setCues(null);
    expect(src.running()).toBe(false);
    sync.setCues([]);
    expect(src.running()).toBe(false);
  });

  test('desligada pelo usuário não ouve; religada volta a ouvir', () => {
    const { sync, src, applied } = setup([700]);
    sync.setEnabled(false);
    sync.setCues(SPANS);
    expect(src.running()).toBe(false);
    sync.check();
    expect(applied).toEqual([]);
    sync.setEnabled(true);
    expect(src.running()).toBe(true);
  });

  test('fonte bloqueada vira aviso, sem palpite', () => {
    const { sync, applied } = setup([700], MIN_FRAMES, 'source');
    sync.setCues(SPANS);
    sync.check();
    sync.check();
    expect(applied).toEqual([]);
    expect(sync.status()).toEqual({ kind: 'blocked', reason: 'source' });
  });

  test('desiste depois do teto de áudio sem acordo (legenda de outro corte)', () => {
    const { sync, src, applied } = setup([null], MAX_FRAMES);
    sync.setCues(SPANS);
    sync.check();
    expect(applied).toEqual([]);
    expect(sync.status().kind).toBe('gave-up');
    expect(src.running()).toBe(false);
  });

  test('trocar de legenda refaz a decisão com o áudio já ouvido', () => {
    const s = setup([400, 400, -900, -900]);
    const { sync, applied } = s;
    sync.setCues(SPANS);
    tick(s);
    tick(s);
    sync.setCues([{ start: 5_000, end: 6_000 }]);
    expect(sync.status().kind).toBe('listening');
    tick(s);
    tick(s);
    expect(applied).toEqual([400, -900]);
  });

  test('pausado: sem áudio novo, o mesmo palpite não conta duas vezes', () => {
    const { sync, applied } = setup([1_000]);
    sync.setCues(SPANS);
    sync.check();
    sync.check();
    sync.check();
    expect(applied).toEqual([]);
  });

  test('título com ajuste guardado (à mão ou pelas falas antes) não é sobrescrito', () => {
    const s = setup([700]);
    s.sync.reset(true);
    s.sync.setCues(SPANS);
    expect(s.src.running()).toBe(false);
    tick(s);
    tick(s);
    expect(s.applied).toEqual([]);
    expect(s.sync.status().kind).toBe('saved');
  });
});

describe('speechStatusText', () => {
  const fmt = (ms: number) => `${ms} ms`;
  test('cada estado tem uma frase para o menu', () => {
    expect(speechStatusText({ kind: 'synced', offsetMs: 1_200 }, fmt)).toBe('Ajustada pelas falas: 1200 ms.');
    expect(speechStatusText({ kind: 'synced', offsetMs: 0 }, fmt)).toContain('já estava');
    expect(speechStatusText({ kind: 'listening', heardMs: 12_000 }, fmt)).toBe('Ouvindo as falas (12 de 60 s)…');
    expect(speechStatusText({ kind: 'listening', heardMs: 90_000 }, fmt)).toContain('90 s ouvidos');
    expect(speechStatusText({ kind: 'blocked', reason: 'source' }, fmt)).toContain('outro site');
  });
});
