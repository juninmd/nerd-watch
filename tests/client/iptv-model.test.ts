import { describe, expect, test } from 'bun:test';
import type { IptvProbeDto } from '../../src/client/api/iptv.ts';
import { addInputs, connectionsLabel, defaultSelection, IPTV_MAX_ITEMS, overLimit, selectedCount, toggleCategory, validityLabel } from '../../src/client/connections/iptv-model.ts';

const probe = (liveTotals: number[], vodTotals: number[] = []): IptvProbeDto => ({
  status: { active: true, expiresAt: null, maxConnections: 1, activeConnections: 0 },
  live: { categories: liveTotals.map((count, i) => ({ id: String(i + 1), name: `L${i + 1}`, count })), total: liveTotals.reduce((a, b) => a + b, 0) },
  vod: { categories: vodTotals.map((count, i) => ({ id: String(i + 50), name: `V${i}`, count })), total: vodTotals.reduce((a, b) => a + b, 0), unplayable: 0 },
});
const login = { server: 'http://h:8080', username: 'u', password: 'p' };

describe('seleção do IPTV', () => {
  test('ao vivo vem marcado se couber no teto; passando do teto, nada vem marcado; filmes nunca', () => {
    expect([...defaultSelection(probe([10, 20], [5])).live]).toEqual(['1', '2']);
    expect(defaultSelection(probe([10, 20], [5])).vod.size).toBe(0);
    expect(defaultSelection(probe([IPTV_MAX_ITEMS, 1])).live.size).toBe(0);
  });
  test('conta o marcado e avisa quando passa do teto', () => {
    const p = probe([2000, 1500]);
    const all = { live: new Set(['1', '2']), vod: new Set<string>() };
    expect(selectedCount(p.live.categories, all.live)).toBe(3500);
    expect(overLimit(p, all)).toEqual(['live']);
    expect(overLimit(p, { live: new Set(['1']), vod: new Set() })).toEqual([]);
  });
  test('toggle não muda o conjunto original', () => {
    const a = new Set(['1']);
    expect([...toggleCategory(a, '2')].sort()).toEqual(['1', '2']);
    expect([...toggleCategory(a, '1')]).toEqual([]);
    expect([...a]).toEqual(['1']);
  });
  test('um pedido por tipo; todas as categorias = sem filtro; tipo sem marcação não gera pedido', () => {
    const p = probe([1, 2], [3]);
    const inputs = addInputs(login, p, { live: new Set(['1', '2']), vod: new Set() }).map((i) => JSON.parse(i));
    expect(inputs).toEqual([{ ...login, kind: 'live' }]);
    const both = addInputs(login, p, { live: new Set(['2']), vod: new Set(['50']) }).map((i) => JSON.parse(i));
    expect(both).toEqual([
      { ...login, kind: 'live', categories: ['2'] },
      { ...login, kind: 'vod' },
    ]);
    expect(addInputs(login, p, { live: new Set(), vod: new Set() })).toEqual([]);
  });
});

describe('textos do status', () => {
  const now = Date.parse('2026-12-27T12:00:00Z');
  test('validade: longe, perto, vencida e sem data', () => {
    expect(validityLabel('2027-06-01T00:00:00Z', now)).toBe('válido até 01/06/2027');
    expect(validityLabel('2026-12-29T00:00:00Z', now)).toBe('expira em 2 dias (29/12/2026)');
    expect(validityLabel('2026-12-20T00:00:00Z', now)).toBe('expirou em 20/12/2026');
    expect(validityLabel(null, now)).toBe('sem data de expiração');
    expect(validityLabel('lixo', now)).toBe('sem data de expiração');
  });
  test('telas simultâneas', () => {
    expect(connectionsLabel(1, 0)).toBe('1 tela ao mesmo tempo');
    expect(connectionsLabel(3, 2)).toBe('3 telas ao mesmo tempo (2 em uso)');
    expect(connectionsLabel(null, null)).toBeNull();
  });
});
