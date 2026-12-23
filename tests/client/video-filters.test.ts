import { describe, expect, test } from 'bun:test';
import { buildChannelList } from '../../src/client/channels/channel-list.ts';
import { ALL, buildTopicTabs } from '../../src/client/channels/channel-topics.ts';
import { orderItems } from '../../src/client/channels/telegram-items.ts';
import { applyVideoFilters, hasFilters, inDurationRange, NO_FILTERS } from '../../src/client/channels/video-filters.ts';

const v = (messageId: string, durationSeconds: number | null, topicId: string | null = null) => ({
  messageId,
  caption: `Vídeo ${messageId}`,
  durationSeconds,
  topicId,
  postedAt: `2026-01-${messageId.padStart(2, '0')}T00:00:00Z`,
});

describe('inDurationRange', () => {
  test('limites: até 10 min é curto, acima de 40 min é longo, o resto é médio', () => {
    expect(inDurationRange(600, 'short')).toBe(true);
    expect(inDurationRange(601, 'short')).toBe(false);
    expect(inDurationRange(601, 'medium')).toBe(true);
    expect(inDurationRange(2400, 'medium')).toBe(true);
    expect(inDurationRange(2401, 'long')).toBe(true);
    expect(inDurationRange(2400, 'long')).toBe(false);
  });
  test('sem duração só aparece em "qualquer duração"', () => {
    for (const range of ['short', 'medium', 'long'] as const) {
      expect(inDurationRange(null, range)).toBe(false);
      expect(inDurationRange(0, range)).toBe(false);
    }
    expect(inDurationRange(null, 'any')).toBe(true);
  });
});

describe('applyVideoFilters', () => {
  const items = [v('1', 300), v('2', 1500), v('3', 3000), v('4', null)];
  const watched = (id: string) => id === '2' || id === '3';
  test('sem filtro devolve a mesma lista', () => {
    expect(hasFilters(NO_FILTERS)).toBe(false);
    expect(applyVideoFilters(items, NO_FILTERS, watched)).toBe(items);
  });
  test('duração e "só não assistidos" se somam e mantêm a ordem', () => {
    expect(applyVideoFilters(items, { duration: 'medium', unwatched: false }, watched).map((i) => i.messageId)).toEqual(['2']);
    expect(applyVideoFilters(items, { duration: 'any', unwatched: true }, watched).map((i) => i.messageId)).toEqual(['1', '4']);
    expect(applyVideoFilters(items, { duration: 'long', unwatched: true }, watched)).toEqual([]);
  });
});

describe("orderItems 'shortest' / 'longest'", () => {
  const items = [v('1', 1500), v('2', null), v('3', 300), v('4', 3000), v('5', 300)];
  test('mais curtos primeiro; empate na ordem de postagem; sem duração no fim', () => {
    expect(orderItems(items, 'shortest').map((i) => i.messageId)).toEqual(['3', '5', '1', '4', '2']);
  });
  test('mais longos primeiro; sem duração continua no fim', () => {
    expect(orderItems(items, 'longest').map((i) => i.messageId)).toEqual(['4', '1', '3', '5', '2']);
    expect(items.map((i) => i.messageId)).toEqual(['1', '2', '3', '4', '5']);
  });
});

describe('buildChannelList com filtros', () => {
  const items = [v('1', 300, null), v('2', 1500, '7'), v('3', 3000, '7'), v('4', 1200, null)];
  const tabs = buildTopicTabs(items, [{ topicId: '7', title: 'Curso', pinned: false }]);
  test('filtra antes de agrupar: o cabeçalho conta só o que aparece', () => {
    const { matches, headings } = buildChannelList(items, 'oldest', ALL, tabs, '', { duration: 'medium', unwatched: false }, () => false);
    expect(matches.map((i) => i.messageId)).toEqual(['4', '2']);
    expect([...headings]).toEqual([
      ['4', 'Geral · 1'],
      ['2', 'Curso · 1'],
    ]);
  });
  test('"só não assistidos" junto com a busca', () => {
    const { matches } = buildChannelList(items, 'oldest', ALL, [], 'vídeo', { duration: 'any', unwatched: true }, (id) => id === '1');
    expect(matches.map((i) => i.messageId)).toEqual(['2', '3', '4']);
  });
});
