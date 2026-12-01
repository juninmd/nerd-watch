import { describe, expect, test } from 'bun:test';
import { pointerGlow } from '../../src/client/ui/pointer-glow.ts';

const rect = { left: 100, top: 50, width: 200, height: 100 };

describe('brilho do ponteiro', () => {
  test('centro: brilho no meio e nenhuma inclinação', () => {
    expect(pointerGlow(rect, 200, 100)).toEqual({ mx: 50, my: 50, rx: 0, ry: 0 });
  });

  test('canto superior esquerdo inclina para cima e para a esquerda', () => {
    expect(pointerGlow(rect, 100, 50)).toEqual({ mx: 0, my: 0, rx: 6, ry: -6 });
  });

  test('fora do cartão satura nas bordas em vez de estourar a inclinação', () => {
    expect(pointerGlow(rect, -500, 9999)).toEqual({ mx: 0, my: 100, rx: -6, ry: -6 });
  });

  test('cartão sem tamanho fica no centro', () => {
    expect(pointerGlow({ left: 0, top: 0, width: 0, height: 0 }, 10, 10)).toEqual({ mx: 50, my: 50, rx: 0, ry: 0 });
  });
});
