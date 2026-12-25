import { describe, expect, test } from 'bun:test';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { canonicalPath, resolveRoute } from '../../src/client/app/routes.tsx';
import { iconPaths } from '../../src/client/ui/icons.ts';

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

  test('iOS: o HTML aponta para um apple-touch-icon de 180 px que existe', async () => {
    const html = await Bun.file('src/client/index.html').text();
    const href = html.match(/rel="apple-touch-icon" href="\/([^"]+)"/)?.[1];
    expect(href).toBe('apple-touch-icon.png');
    const png = new DataView(await Bun.file(join(DIR, href as string)).arrayBuffer());
    expect([png.getUint32(16), png.getUint32(20)]).toEqual([180, 180]);
  });

  test('o ícone instalado é o mesmo rolo de filme do topo do app', async () => {
    const circles = (s: string): string[] => s.match(/<circle[^>]*>/g) ?? [];
    const svg = await Bun.file(join(DIR, 'icon.svg')).text();
    expect(circles(svg)).toEqual(circles(iconPaths('reel')));
  });
});
