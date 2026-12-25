import { describe, expect, test } from 'bun:test';
import { CARD_H, drawShareCard } from '../../src/client/stats/share-card.ts';

interface Drawn {
  text: string;
  y: number;
  size: number;
}

/** Contexto de mentira: guarda cada texto com a posição e o tamanho da fonte; o resto do desenho não importa aqui. */
const recorder = (): { ctx: CanvasRenderingContext2D; drawn: Drawn[] } => {
  const drawn: Drawn[] = [];
  const state: Record<string, unknown> = {
    font: '',
    fillText: (text: string, _x: number, y: number) => drawn.push({ text, y, size: Number(/(\d+)px/.exec(String(state.font))?.[1]) }),
    measureText: (text: string) => ({ width: text.length * 10 }),
  };
  const noop = (): void => {};
  const ctx = new Proxy(state, { get: (t, k: string) => t[k] ?? noop });
  return { ctx: ctx as unknown as CanvasRenderingContext2D, drawn };
};

describe('cartão "Meu ano"', () => {
  test('o rodapé não encosta no nome dos meses e cabe no painel', () => {
    const { ctx, drawn } = recorder();
    drawShareCard(ctx, { year: 2026, headline: '16 títulos concluídos em 2026', tiles: [], months: Array(12).fill(1), footer: 'rodapé' });
    const month = drawn.find((d) => d.text === 'Jan');
    const footer = drawn.find((d) => d.text === 'rodapé');
    if (!month || !footer) throw new Error('faltou desenhar o mês ou o rodapé');
    expect(footer.y - footer.size - month.y).toBeGreaterThanOrEqual(24);
    expect(footer.y).toBeLessThan(CARD_H - 48);
  });
});
