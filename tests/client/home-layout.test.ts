import { beforeEach, describe, expect, test } from 'bun:test';
import { moveBoard, toggleHidden } from '../../src/client/addons/catalog-prefs.ts';
import { HOME_SECTIONS, homeSectionOrder, readHomeLayout, saveHomeLayout } from '../../src/client/home/home-layout.ts';

const all = HOME_SECTIONS.map((s) => s.key);
const store = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  clear: () => store.clear(),
} as Storage;

describe('layout do Início', () => {
  beforeEach(() => localStorage.clear());

  test('sem escolha, a ordem padrão mostra todas as seções', () => {
    expect(homeSectionOrder(readHomeLayout())).toEqual(all);
  });

  test('subir e esconder sobrevivem a recarregar a página', () => {
    let p = moveBoard(HOME_SECTIONS, readHomeLayout(), 'public', -1);
    p = toggleHidden(p, 'status', true);
    saveHomeLayout(p);
    const order = homeSectionOrder(readHomeLayout());
    expect(order).not.toContain('status');
    expect(order.indexOf('public')).toBeLessThan(order.indexOf('addons'));
  });

  test('storage corrompido ou chave desconhecida não quebra a tela', () => {
    localStorage.setItem('nw.home.sections', '{"order":[1,"ghost"],"hidden":"x"}');
    expect(homeSectionOrder(readHomeLayout())).toEqual(all);
    localStorage.setItem('nw.home.sections', 'não é json');
    expect(homeSectionOrder(readHomeLayout())).toEqual(all);
  });
});
