import { describe, expect, test } from 'bun:test';
import { type OrientationLike, syncOrientationLock } from '../../src/client/player/fullscreen-orientation.ts';

const fake = () => {
  const calls: string[] = [];
  const orientation: OrientationLike = {
    lock: async (o) => void calls.push(`lock:${o}`),
    unlock: () => void calls.push('unlock'),
  };
  return { calls, orientation };
};

describe('syncOrientationLock: tela cheia no celular vira paisagem', () => {
  test('entra em tela cheia no toque: trava em paisagem', () => {
    const { calls, orientation } = fake();
    syncOrientationLock(true, true, orientation);
    expect(calls).toEqual(['lock:landscape']);
  });

  test('sai da tela cheia: destrava para o app voltar a girar livremente', () => {
    const { calls, orientation } = fake();
    syncOrientationLock(false, true, orientation);
    expect(calls).toEqual(['unlock']);
  });

  test('mouse (desktop) nunca mexe na orientação', () => {
    const { calls, orientation } = fake();
    syncOrientationLock(true, false, orientation);
    syncOrientationLock(false, false, orientation);
    expect(calls).toEqual([]);
  });

  test('navegador sem a API, ou com lock recusado, não quebra', async () => {
    expect(() => syncOrientationLock(true, true, undefined)).not.toThrow();
    expect(() => syncOrientationLock(true, true, {})).not.toThrow();
    const rejecting: OrientationLike = { lock: () => Promise.reject(new Error('NotSupportedError')) };
    expect(() => syncOrientationLock(true, true, rejecting)).not.toThrow();
    await Promise.resolve();
  });
});
