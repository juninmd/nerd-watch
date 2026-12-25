import { describe, expect, test } from 'bun:test';
import { installWakeLock } from '../../src/client/player/wake-lock.ts';

type FakeVideo = { tagName: 'VIDEO'; paused: boolean; ended: boolean };

const setup = () => {
  const doc = new EventTarget() as EventTarget & { visibilityState: string; querySelectorAll: () => FakeVideo[] };
  const video: FakeVideo = { tagName: 'VIDEO', paused: true, ended: false };
  doc.visibilityState = 'visible';
  doc.querySelectorAll = () => [video];
  const log: string[] = [];
  let dropBySystem = () => {};
  const nav = {
    wakeLock: {
      request: async () => {
        log.push('request');
        return {
          release: async () => void log.push('release'),
          addEventListener: (_: 'release', cb: () => void) => {
            dropBySystem = cb;
          },
        };
      },
    },
  };
  const fire = (type: string) => {
    const ev = new Event(type);
    Object.defineProperty(ev, 'target', { value: video });
    doc.dispatchEvent(ev);
  };
  const stop = installWakeLock(doc as unknown as Document, nav);
  return { video, log, fire, stop, doc, drop: () => dropBySystem() };
};

const tick = () => new Promise((r) => setTimeout(r, 0));

describe('tela acesa enquanto toca', () => {
  test('pede o bloqueio no play e solta na pausa', async () => {
    const { video, log, fire } = setup();
    video.paused = false;
    fire('play');
    await tick();
    expect(log).toEqual(['request']);
    video.paused = true;
    fire('pause');
    await tick();
    expect(log).toEqual(['request', 'release']);
  });

  // O navegador solta sozinho ao trocar de aba: na volta, ainda tocando, pede de novo.
  test('volta a pedir quando a aba fica visível de novo', async () => {
    const { video, log, fire, doc } = setup();
    video.paused = false;
    fire('play');
    await tick();
    doc.visibilityState = 'hidden';
    doc.dispatchEvent(new Event('visibilitychange'));
    doc.visibilityState = 'visible';
    doc.dispatchEvent(new Event('visibilitychange'));
    await tick();
    expect(log).toEqual(['request', 'request']);
  });

  // Barra e página dando play juntas: um pedido só, senão o primeiro bloqueio nunca é solto.
  test('dois play seguidos abrem um pedido só', async () => {
    const { video, log, fire } = setup();
    video.paused = false;
    fire('play');
    fire('play');
    await tick();
    expect(log).toEqual(['request']);
  });

  // Economia de bateria solta o bloqueio com o vídeo tocando: o próximo play precisa pedir de novo.
  test('pede de novo depois que o sistema soltou', async () => {
    const { video, log, fire, drop } = setup();
    video.paused = false;
    fire('play');
    await tick();
    drop();
    fire('play');
    await tick();
    expect(log).toEqual(['request', 'request']);
  });

  test('sem a API, não faz nada', () => {
    expect(() => installWakeLock(new EventTarget() as unknown as Document, {})()).not.toThrow();
  });
});
