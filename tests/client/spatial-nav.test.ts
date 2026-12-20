import { describe, expect, test } from 'bun:test';
import { type Box, pickNeighbor } from '../../src/client/ui/spatial-nav.ts';

const box = (col: number, row: number): Box => ({ left: col * 100, top: row * 160, right: col * 100 + 80, bottom: row * 160 + 140 });
// Duas fileiras de 3 cartões: índices 0-2 em cima, 3-5 embaixo.
const GRID = [box(0, 0), box(1, 0), box(2, 0), box(0, 1), box(1, 1), box(2, 1)];

describe('navegação por setas entre cartões', () => {
  test('←→ andam na fileira e param na ponta', () => {
    expect(pickNeighbor(GRID, 0, 'right')).toBe(1);
    expect(pickNeighbor(GRID, 2, 'left')).toBe(1);
    expect(pickNeighbor(GRID, 2, 'right')).toBeNull();
  });

  test('↑↓ ficam na coluna em vez de saltar na diagonal', () => {
    expect(pickNeighbor(GRID, 1, 'down')).toBe(4);
    expect(pickNeighbor(GRID, 5, 'up')).toBe(2);
    expect(pickNeighbor(GRID, 1, 'up')).toBeNull();
  });

  test('→ não escapa para a fileira de baixo se a de cima ainda tem cartão', () => {
    expect(pickNeighbor(GRID, 3, 'right')).toBe(4);
  });

  test('índice inválido ou lista de um cartão não tem vizinho', () => {
    expect(pickNeighbor(GRID, 9, 'right')).toBeNull();
    expect(pickNeighbor([box(0, 0)], 0, 'down')).toBeNull();
  });
});
