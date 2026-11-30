import { describe, expect, test } from 'bun:test';
import {
  goKeys,
  isNavActive,
  MOBILE_TABS,
  NAV_GROUPS,
  NAV_ITEMS,
  readNavCompact,
  sectionFor,
  SECTIONS,
  writeNavCompact,
} from '../../src/client/app/nav-model.ts';
import { resolveRoute } from '../../src/client/app/routes.tsx';

const item = (path: string) => NAV_ITEMS.find((i) => i.path === path) as (typeof NAV_ITEMS)[number];

describe('menu lateral', () => {
  test('seis destinos em três grupos, e todo item e aba aponta para uma rota que existe', () => {
    expect(NAV_GROUPS.map((g) => g.label)).toEqual(['Meu espaço', 'Descobrir', 'Sistema']);
    expect(NAV_ITEMS.map((i) => i.label)).toEqual(['Início', 'Biblioteca', 'Agenda', 'Explorar', 'Canais', 'Ajustes']);
    for (const i of NAV_ITEMS) expect(resolveRoute(i.path)).not.toBeNull();
    for (const s of Object.values(SECTIONS)) for (const t of s.tabs) expect(resolveRoute(t.path)).not.toBeNull();
  });

  test('toda rota antiga acende um destino do menu e mostra as abas da família', () => {
    const old = ['/lists', '/diary', '/stats', '/descobrir', '/public-domain', '/connections', '/addons', '/credentials', '/data'];
    for (const path of old) {
      expect(NAV_ITEMS.filter((i) => isNavActive(i, path)).length).toBe(1);
      expect(sectionFor(path)?.active).toBe(path);
    }
    expect(isNavActive(item('/settings'), '/addons')).toBe(true);
    expect(isNavActive(item('/search'), '/addons/abc/movie/tt1')).toBe(true);
    expect(sectionFor('/addons/abc')).toBeNull();
    expect(sectionFor('/title/tmdb/tv/1')).toBeNull();
    expect(sectionFor('/lists/minha')?.active).toBe('/lists');
  });

  test('todo caminho do menu é único e todo grupo tem itens', () => {
    const paths = NAV_ITEMS.map((i) => i.path);
    expect(new Set(paths).size).toBe(paths.length);
    for (const g of NAV_GROUPS) expect(g.items.length).toBeGreaterThan(0);
  });

  test('não há dois itens com a mesma letra de atalho nem o mesmo caminho', () => {
    expect(new Set(NAV_ITEMS.map((i) => i.key)).size).toBe(NAV_ITEMS.length);
    expect(new Set(NAV_ITEMS.map((i) => i.path)).size).toBe(NAV_ITEMS.length);
  });

  test('detalhe do título fica na Biblioteca e o player nos Canais; só um item ativo por vez', () => {
    expect(isNavActive(item('/library'), '/title/tmdb/tv/1')).toBe(true);
    expect(isNavActive(item('/telegram'), '/watch/abc/1')).toBe(true);
    expect(isNavActive(item('/'), '/library')).toBe(false);
    for (const path of ['/', '/library', '/lists/abc', '/data', '/settings', '/telegram/x', '/public-domain', '/agenda']) {
      expect(NAV_ITEMS.filter((i) => isNavActive(i, path)).length).toBe(1);
    }
  });

  test('o início só vale na raiz', () => {
    expect(isNavActive(item('/'), '/')).toBe(true);
    expect(isNavActive(item('/'), '/library')).toBe(false);
  });

  test('telas filhas ativam o item da família', () => {
    expect(isNavActive(item('/library'), '/title/tmdb/tv/123')).toBe(true);
    expect(isNavActive(item('/telegram'), '/watch/abc')).toBe(true);
    expect(isNavActive(item('/library'), '/lists/minha-lista')).toBe(true);
  });

  test('a barra do celular tem 4 atalhos e todos existem no menu', () => {
    expect(MOBILE_TABS.map((i) => i.path)).toEqual(['/', '/search', '/library', '/agenda']);
    for (const tab of MOBILE_TABS) expect(NAV_ITEMS).toContain(tab);
  });

  test('atalhos g + letra: os do menu e os apelidos antigos continuam valendo', () => {
    const keys = goKeys();
    expect(keys.h).toBe('/');
    expect(keys.i).toBe('/');
    expect(keys.b).toBe('/library');
    expect(keys.t).toBe('/telegram');
    expect(keys.c).toBe('/connections');
    expect(keys.x).toBe('/connections');
    expect(keys.d).toBe('/data');
    expect(keys.l).toBe('/lists');
    expect(keys.e).toBe('/stats');
    expect(keys.r).toBe('/diary');
    expect(keys.u).toBe('/descobrir');
    expect(keys.o).toBe('/addons');
    expect(keys.k).toBe('/credentials');
    expect(keys.j).toBe('/settings');
    expect(keys.s).toBe('/search');
    expect(keys.p).toBe('/public-domain');
  });

  test('preferência de menu compacto sobrevive e tolera storage quebrado', () => {
    const mem: Record<string, string> = {};
    const storage = {
      getItem: (k: string) => mem[k] ?? null,
      setItem: (k: string, v: string) => {
        mem[k] = v;
      },
    };
    expect(readNavCompact(storage)).toBe(false);
    writeNavCompact(true, storage);
    expect(readNavCompact(storage)).toBe(true);
    const broken = {
      getItem: () => {
        throw new Error('bloqueado');
      },
      setItem: () => {
        throw new Error('bloqueado');
      },
    };
    expect(readNavCompact(broken)).toBe(false);
    expect(() => writeNavCompact(true, broken)).not.toThrow();
  });
});
