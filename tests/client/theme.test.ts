import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { nextThemePref, parseThemePref, resolveTheme, THEME_COLOR } from '../../src/client/app/theme.ts';

describe('tema', () => {
  test('preferência inválida ou ausente cai no escuro (padrão do app)', () => {
    expect(parseThemePref(null)).toBe('dark');
    expect(parseThemePref('roxo')).toBe('dark');
    expect(parseThemePref('light')).toBe('light');
    expect(parseThemePref('system')).toBe('system');
  });

  test('"sistema" acompanha o aparelho; as outras ignoram', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
    expect(resolveTheme('light', true)).toBe('light');
  });

  test('o botão cicla escuro → claro → sistema → escuro', () => {
    expect(nextThemePref('dark')).toBe('light');
    expect(nextThemePref('light')).toBe('system');
    expect(nextThemePref('system')).toBe('dark');
  });

  test('theme-color de cada tema é o --sn-color-bg do sonido-theme.css (fundo que o usuário vê)', () => {
    const css = readFileSync(join(import.meta.dir, '../../src/client/styles/sonido-theme.css'), 'utf8');
    const bg = (selector: RegExp): string => {
      const v = css.match(selector)?.[1]?.match(/--sn-color-bg:\s*(#[0-9a-fA-F]{3,6})\s*;/)?.[1];
      if (!v) throw new Error('--sn-color-bg não encontrado em sonido-theme.css');
      return v.length === 4 ? `#${[...v.slice(1)].map((c) => c + c).join('')}` : v.toLowerCase();
    };
    expect(THEME_COLOR.dark).toBe(bg(/:root:not\(\[data-theme="light"\]\)\s*\{([^}]*)\}/));
    expect(THEME_COLOR.light).toBe(bg(/:root\[data-theme="light"\]\s*\{([^}]*)\}/));
  });
});
