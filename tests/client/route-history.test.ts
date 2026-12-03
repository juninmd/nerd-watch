import { describe, expect, test } from 'bun:test';
import { hasAppBack, routeHistoryState } from '../../src/client/app/scroll-memory.ts';

describe('Voltar no histórico do Nerd Watch', () => {
  test('uma entrada direta sem rota anterior usa o destino de reserva', () => {
    expect(hasAppBack(routeHistoryState(null, '/title/tvmaze/tv/82', false))).toBe(false);
  });

  test('uma navegação interna preserva a origem ao recarregar a página', () => {
    const title = '/title/tvmaze/tv/82';
    const navigated = routeHistoryState(null, title, true);
    expect(hasAppBack(routeHistoryState(navigated, title, false))).toBe(true);
  });

  test('voltar à primeira rota não herda a origem da tela que acabou de sair', () => {
    const first = routeHistoryState(null, '/library', false);
    expect(hasAppBack(routeHistoryState(first, '/library', true))).toBe(false);
  });
});
