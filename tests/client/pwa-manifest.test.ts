import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { canonicalPath, resolveRoute } from '../../src/client/app/routes.tsx';

const DIR = 'src/client/pwa';
const manifest = (await Bun.file(join(DIR, 'manifest.webmanifest')).json()) as {
  display: string;
  icons: { src: string; sizes: string; type: string; purpose?: string }[];
  shortcuts: { name: string; url: string }[];
};

describe('manifesto do PWA: instalável no Android', () => {
  test('tem ícone PNG 192 e 512 e um maskable, todos existentes no repositório', () => {
    const png = manifest.icons.filter((i) => i.type === 'image/png');
    expect(png.some((i) => i.sizes === '192x192')).toBe(true);
    expect(png.some((i) => i.sizes === '512x512' && (i.purpose ?? 'any') === 'any')).toBe(true);
    expect(png.some((i) => i.purpose === 'maskable')).toBe(true);
    for (const icon of manifest.icons) expect(existsSync(join(DIR, icon.src.replace(/^\//, '')))).toBe(true);
  });

  test('abre em janela própria e cada atalho aponta para uma rota que existe', () => {
    expect(manifest.display).toBe('standalone');
    for (const s of manifest.shortcuts) expect(resolveRoute(canonicalPath(s.url))).not.toBeNull();
  });
});
