import { describe, expect, test } from 'bun:test';
import { createLatestGate } from '../../src/client/stats/latest-request.ts';

// Regressão: ano/ritmo trocados depressa; a resposta do pedido antigo chega depois e não pode sobrescrever a nova.
describe('createLatestGate (estatísticas)', () => {
  test('resposta antiga que chega por último é descartada', () => {
    const gate = createLatestGate();
    const screen: { value: string | null } = { value: null };

    // Pedido 1 (ano 2024, ritmo 1) e depois pedido 2 (ano 2025, ritmo 2).
    const isLatest1 = gate.begin();
    const isLatest2 = gate.begin();

    // A resposta nova chega primeiro e é aplicada.
    if (isLatest2()) screen.value = '2025 / 2 h';
    // A resposta antiga chega depois: não pode aparecer.
    if (isLatest1()) screen.value = '2024 / 1 h';

    expect(screen.value).toBe('2025 / 2 h');
  });

  test('o pedido atual continua válido até outro começar', () => {
    const gate = createLatestGate();
    const first = gate.begin();
    expect(first()).toBe(true);
    const second = gate.begin();
    expect(first()).toBe(false);
    expect(second()).toBe(true);
  });
});
