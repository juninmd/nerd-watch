import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// WCAG 2.x: texto normal precisa de 4.5:1 (AA).
const AA_NORMAL = 4.5;

const luminance = (hex: string): number => {
  const n = Number.parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * (r ?? 0) + 0.7152 * (g ?? 0) + 0.0722 * (b ?? 0);
};

const contrastRatio = (a: string, b: string): number => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

// Tokens vêm do Sonido (padrão) e do mapeamento do app (sonido-theme.css), que vence o padrão.
const read = (path: string): string => readFileSync(join(import.meta.dir, '../../', path), 'utf8');
const sonido = read('node_modules/@juninmd/sonido/dist/tokens.css');
const appTheme = read('src/client/styles/sonido-theme.css');
const block = (css: string, selector: RegExp): string => css.match(selector)?.[1] ?? '';

const DARK = [
  block(appTheme, /:root\[data-theme="sala-escura"\]\s*\{([^}]*)\}/),
  block(sonido, /:root\s*\{([^}]*)\}/),
];
const LIGHT = [
  block(appTheme, /:root\[data-theme="light"\]\s*\{([^}]*)\}/),
  block(sonido, /:root\[data-theme="light"\][^{]*\{([^}]*)\}/),
];

const value = (blocks: string[], name: string): string => {
  for (const b of blocks) {
    const m = b.match(new RegExp(`--sn-${name}:\\s*([^;]+);`));
    if (m?.[1]) return m[1].trim();
  }
  throw new Error(`token --sn-${name} não encontrado`);
};
const hex = (blocks: string[], name: string): string => {
  const v = value(blocks, name);
  if (/^#[0-9a-fA-F]{3}$/.test(v)) return `#${[...v.slice(1)].map((c) => c + c).join('')}`;
  if (!/^#[0-9a-fA-F]{6}$/.test(v)) throw new Error(`--sn-${name} não é hex: ${v}`);
  return v;
};
const gradientStops = (blocks: string[]): string[] => value(blocks, 'gradient').match(/#[0-9a-fA-F]{6}/g) ?? [];
const SURFACES = ['color-bg', 'color-surface', 'color-surface-2', 'color-surface-hover'];

describe('contraste dos tokens de texto', () => {
  test('helper bate com a referência WCAG (preto sobre branco = 21:1)', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
  });

  for (const name of ['color-text', 'color-text-dim', 'color-text-faint']) {
    test(`--sn-${name} tem 4.5:1 em todas as superfícies (metadados e placeholders não somem)`, () => {
      for (const s of SURFACES) expect(contrastRatio(hex(DARK, name), hex(DARK, s))).toBeGreaterThanOrEqual(AA_NORMAL);
    });
  }
});

describe('contraste dos cabeçalhos de dia da agenda', () => {
  test('o cabeçalho de dia é o Section do Sonido (texto principal, sem cor própria) e tem 4.5:1 em todas as superfícies', () => {
    const page = read('src/client/calendar/calendar-page.tsx');
    expect(page).toContain('<Section key={date} title={dayLabel(date)}');
    for (const s of SURFACES) expect(contrastRatio(hex(DARK, 'color-text'), hex(DARK, s))).toBeGreaterThanOrEqual(AA_NORMAL);
  });
});

describe('contraste do rótulo sobre o gradiente primário', () => {
  test('botões e chips ativos: o texto sobre acento tem 4.5:1 em cada parada do gradiente', () => {
    const stops = gradientStops(DARK);
    expect(stops.length).toBeGreaterThanOrEqual(2);
    const onAccent = hex(DARK, 'color-on-accent');
    for (const stop of stops) expect(contrastRatio(onAccent, stop)).toBeGreaterThanOrEqual(AA_NORMAL);
  });
});

describe('tema claro', () => {
  // Nome do conceito → token do Sonido que o representa no tema claro.
  const LIGHT_TOKENS = {
    text: 'color-text',
    'text-dim': 'color-text-dim',
    'text-faint': 'color-text-faint',
    link: 'color-accent-2',
    danger: 'color-danger',
    warning: 'color-warning',
    signal: 'color-aqua',
  } as const;

  for (const [concept, name] of Object.entries(LIGHT_TOKENS)) {
    test(`${concept} (--sn-${name}) tem 4.5:1 em todas as superfícies claras`, () => {
      for (const s of SURFACES) expect(contrastRatio(hex(LIGHT, name), hex(LIGHT, s))).toBeGreaterThanOrEqual(AA_NORMAL);
    });
  }

  test('botões e chips ativos: branco sobre o gradiente claro tem 4.5:1', () => {
    const stops = gradientStops(LIGHT);
    expect(stops.length).toBeGreaterThanOrEqual(2);
    for (const stop of stops) expect(contrastRatio('#ffffff', stop)).toBeGreaterThanOrEqual(AA_NORMAL);
  });
});
