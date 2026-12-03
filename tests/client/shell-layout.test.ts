import { describe, expect, test } from 'bun:test';
import { shellLayout, type ShellLayoutInput } from '../../src/client/app/shell-layout.ts';

const base: ShellLayoutInput = { narrow: false, navTop: true, drawerOpen: false, compact: false, immersive: false };

describe('casca responsiva sem CSS', () => {
  test('desktop com navegação no topo: links no cabeçalho, sem menu lateral nem abas', () => {
    const l = shellLayout(base);
    expect(l.topLinks).toBe(true);
    expect(l.sidebar).toBe(false);
    expect(l.tabs).toBe(false);
    expect(l.menuButton).toBe(false);
  });

  test('desktop com menu lateral: a barra aparece e o recolhido vale só para ela', () => {
    const l = shellLayout({ ...base, navTop: false, compact: true });
    expect(l.sidebar).toBe(true);
    expect(l.sidebarCompact).toBe(true);
    expect(l.topLinks).toBe(false);
  });

  test('celular: o menu fica fechado até o botão abrir a gaveta, como painel modal', () => {
    expect(shellLayout({ ...base, narrow: true }).drawer).toBe(false);
    const open = shellLayout({ ...base, narrow: true, drawerOpen: true });
    expect(open.sidebar).toBe(false);
    expect(open.drawer).toBe(true);
    expect(shellLayout({ ...base, drawerOpen: true }).drawer).toBe(false);
    expect(open.sidebarCompact).toBe(false);
  });

  test('celular mostra abas e botão de menu; o player em tela cheia esconde as abas', () => {
    const l = shellLayout({ ...base, narrow: true });
    expect(l.tabs).toBe(true);
    expect(l.menuButton).toBe(true);
    expect(shellLayout({ ...base, narrow: true, immersive: true }).tabs).toBe(false);
  });

  test('o recolhido e os botões de modo são preferências de desktop', () => {
    const phone = shellLayout({ ...base, narrow: true, navTop: false, compact: true });
    expect(phone.sidebarCompact).toBe(false);
    expect(phone.sidebarToggles).toBe(false);
  });
});
