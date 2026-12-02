import { describe, expect, test } from 'bun:test';
import { type FocusTarget, restoreFocus } from '../../src/client/ui/focus-restore.ts';

const target = (connected = true, acceptsFocus = true) => {
  const el = { isConnected: connected, calls: 0, focused: false, focus() { el.calls++; if (acceptsFocus) el.focused = true; } };
  return el satisfies FocusTarget & Record<string, unknown>;
};

describe('restoreFocus', () => {
  test('foca de uma vez quando a página não está inert', () => {
    const el = target();
    const queue: Array<() => void> = [];
    restoreFocus(el, (t) => (t as typeof el).focused, (fn) => queue.push(fn));
    expect(el.calls).toBe(1);
    expect(queue).toHaveLength(0);
  });

  test('com o diálogo modal ainda aberto o foco falha, e tenta de novo no próximo quadro', () => {
    const el = target(true, false);
    const queue: Array<() => void> = [];
    restoreFocus(el, (t) => (t as typeof el).focused, (fn) => queue.push(fn));
    expect(queue).toHaveLength(1);
    queue[0]?.();
    expect(el.calls).toBe(2);
  });

  test('gatilho que saiu do DOM ou ausente não é focado', () => {
    const gone = target(false);
    restoreFocus(gone, () => false, () => undefined);
    expect(gone.calls).toBe(0);
    expect(() => restoreFocus(null, () => false, () => undefined)).not.toThrow();
  });
});
