import { describe, expect, test } from 'bun:test';
import { loginPage } from '../../src/server/http/access-page.ts';

const luminance = (hex: string): number => {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((i) => {
    const c = Number.parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string): number => {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

/** Um mapa de variáveis por bloco `:root` do CSS da página: claro, escuro do sistema e escuro forçado. */
const palettes = [...loginPage().matchAll(/:root[^{]*\{([^}]*)\}/g)].map(
  (m) => Object.fromEntries([...(m[1] ?? '').matchAll(/--([\w-]+): (#[0-9a-f]{6})/g)].map((v) => [v[1], v[2]])) as Record<string, string>,
);

describe('cores da tela de login', () => {
  test('texto com 4,5:1 e contorno de campo, foco e marca com 3:1, nos dois temas', () => {
    expect(palettes).toHaveLength(3);
    for (const p of palettes) {
      const ratio = (a: string, b: string): number => contrast(p[a] as string, p[b] as string);
      for (const [a, b] of [['fg', 'bg'], ['fg', 'card'], ['on-btn', 'btn'], ['err', 'card']] as const) expect(ratio(a, b)).toBeGreaterThanOrEqual(4.5);
      for (const [a, b] of [['line', 'card'], ['line', 'bg'], ['accent', 'card'], ['btn', 'card']] as const) expect(ratio(a, b)).toBeGreaterThanOrEqual(3);
    }
  });

  test('o fundo escuro é o mesmo do tema padrão do app', async () => {
    const tokens = await Bun.file('src/client/styles/tokens.css').text();
    expect(palettes[1]?.bg).toBe(tokens.match(/--sn-color-bg: (#[0-9a-f]{6})/)?.[1]);
    expect(palettes[1]).toEqual(palettes[2]);
  });
});
