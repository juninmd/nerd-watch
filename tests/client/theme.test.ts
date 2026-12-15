import { describe, expect, test } from 'bun:test';
import { SONIDO_THEMES } from '@juninmd/sonido';
import { DEFAULT_THEME, nextThemePref, parseThemePref, resolveTheme, SYSTEM_PREF, THEME_PREFS, themeColor } from '../../src/client/app/theme.ts';

describe('tema', () => {
  test('preferência inválida ou ausente cai na Sala escura (padrão do app)', () => {
    expect(parseThemePref(null)).toBe(DEFAULT_THEME);
    expect(parseThemePref('roxo')).toBe(DEFAULT_THEME);
    expect(parseThemePref('light')).toBe('light');
    expect(parseThemePref('dracula')).toBe('dracula');
    expect(parseThemePref('system')).toBe('system');
  });

  test('"sistema" acompanha o aparelho; os outros ignoram', () => {
    expect(resolveTheme('system', true)).toBe(DEFAULT_THEME);
    expect(resolveTheme('system', false)).toBe('light');
    expect(resolveTheme('aurora', false)).toBe('aurora');
  });

  test('o atalho cicla por todos os temas e volta ao início', () => {
    let pref: string = SYSTEM_PREF;
    const seen = new Set<string>();
    for (let i = 0; i < THEME_PREFS.length; i++) {
      seen.add(pref);
      pref = nextThemePref(pref);
    }
    expect(seen.size).toBe(THEME_PREFS.length);
    expect(pref).toBe(SYSTEM_PREF);
  });

  test('theme-color acompanha o fundo do tema escolhido', () => {
    expect(themeColor(DEFAULT_THEME)).toBe('#050506');
    expect(themeColor('hueco-mundo')).toBe('#050506');
    expect(themeColor('light')).toBe(SONIDO_THEMES.find((t) => t.id === 'light')?.swatch[0] ?? '');
  });
});
