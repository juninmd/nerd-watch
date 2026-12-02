import { describe, expect, test } from 'bun:test';
import { readFileSync, readdirSync } from 'node:fs';

const css = readFileSync('src/client/styles.css', 'utf8');

describe('camadas de CSS (Tailwind + Sonido)', () => {
  test('a ordem das camadas é a primeira regra: utilities vencem Sonido e app', () => {
    const first = css.split('\n').find((l) => l.startsWith('@layer') || l.startsWith('@import'));
    expect(first).toBe('@layer theme, base, sonido, components, utilities;');
  });

  test('o CSS do Sonido entra antes do CSS do app, e o do app fica em "components"', () => {
    expect(css.indexOf('@juninmd/sonido/styles.css')).toBeLessThan(css.indexOf('./styles/'));
    const local = css.split('\n').filter((l) => l.includes('./styles/'));
    expect(local.length).toBe(readdirSync('src/client/styles').filter((f) => f.endsWith('.css')).length);
    for (const l of local) expect(l).toContain('layer(components)');
  });

  test('utilities do Tailwind entram na camada "utilities", por último', () => {
    expect(css.trimEnd().endsWith('@import "tailwindcss/utilities.css" layer(utilities);')).toBe(true);
  });
});
