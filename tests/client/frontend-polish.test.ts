import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const source = (file: string): string => readFileSync(join(import.meta.dir, '../../src/client', file), 'utf8');

describe('polimento de acessibilidade e toque', () => {
  test('o botão de busca tira o nome do próprio texto, sem aria-label divergente; no celular o nome segue na árvore', () => {
    const topbar = source('app/topbar.tsx');
    expect(topbar).toMatch(/<span>Buscar<\/span>/);
    expect(topbar).not.toMatch(/aria-label="Buscar"/);
    const shell = source('styles/shell.css');
    expect(shell).toMatch(/\.topbar__search span \{[^}]*clip-path: inset\(50%\)/);
  });

  test('campos têm 16 px no toque para o iOS não dar zoom, e abas de seção atingem 44 px', () => {
    const css = source('styles/screens.css');
    const coarse = css.slice(css.indexOf('@media (pointer: coarse)'));
    expect(coarse).toMatch(/font-size:\s*max\(16px,\s*1em\)/);
    expect(coarse).toContain('.section-links__link');
    expect(coarse).toMatch(/min-inline-size:\s*var\(--sn-hit\)/);
    expect(source('styles/base.css')).toContain('.toolbar > .sn-field');
  });

  test('a margem da casca respeita a área segura do aparelho', () => {
    const tokens = source('styles/tokens.css');
    expect(tokens).toMatch(/--nw-gutter:[^;]*env\(safe-area-inset-left/);
    expect(tokens).toMatch(/--nw-gutter:[^;]*env\(safe-area-inset-right/);
  });

  test('o gatilho de busca tem borda de controle visível nos dois temas', () => {
    const shell = source('styles/shell.css');
    expect(shell).toMatch(/\.topbar__search \{[^}]*border:\s*1px solid var\(--sn-color-border-control\)/);
  });

  test('overlay sazonal não desenha partículas sobre conteúdo, botões ou títulos', () => {
    expect(source('app/shell.tsx')).not.toContain('SeasonFx');
    expect(source('app/season-fx.tsx')).not.toContain('SeasonFx');
    expect(source('styles/season.css')).not.toMatch(/\.nw-season-fx/);
  });

  test('paleta esconde teclas de desktop no toque e oferece um botão de fechar de 44 px', () => {
    const shell = source('styles/shell.css');
    expect(shell).toMatch(
      /@media \(pointer: coarse\), \(width <= 768px\) \{[\s\S]*\.sn-palette__foot,[\s\S]*display:\s*none/,
    );
    expect(shell).toMatch(
      /@media \(pointer: coarse\), \(width <= 768px\) \{[\s\S]*\.sn-palette__in > kbd,[\s\S]*\.sn-palette__keys/,
    );
    const palette = source('app/palette-dialog.tsx');
    expect(palette).toContain('nw-palette-close');
    expect(palette).toMatch(/aria-label="Fechar/);
    const close = shell.match(/\.nw-palette-close \{[^}]*\}/)?.[0] ?? '';
    expect(close).toContain('inline-size: var(--sn-hit)');
    expect(close).toContain('block-size: var(--sn-hit)');
  });
});

describe('polimento visual e de movimento', () => {
  test('destaque sem capa encolhe até o conteúdo e a miniatura sem arte mostra a inicial', () => {
    expect(source('styles/home.css')).toMatch(/\.billboard\[data-size="home"\]\[data-art="none"\]/);
    const billboard = source('home/home-billboard.tsx');
    expect(billboard).toContain("const art = item.backdrop ? 'wide' : item.poster ? 'poster' : 'none';");
    expect(billboard).toContain('billboard__pick-fallback');
  });

  test('hover só existe em ponteiro fino e o movimento respeita prefers-reduced-motion', () => {
    const home = source('styles/home.css');
    expect(home).toMatch(/@media \(hover: hover\) and \(pointer: fine\)/);
    expect(home).not.toMatch(/^\.home-prompt__field:hover/m);
    const motion = source('styles/motion.css');
    expect(motion).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
    expect(motion).toContain('.billboard__pick img');
    expect(source('styles/tokens.css')).toContain('cubic-bezier(0.16, 1, 0.3, 1)');
  });
});

describe('polimento de carregamento', () => {
  test('a imagem principal do destaque reserva proporção e é prioritária; as demais são lazy', () => {
    const billboard = source('ui/billboard.tsx');
    expect(billboard).toMatch(/width=\{1280\}/);
    expect(billboard).toMatch(/height=\{720\}/);
    expect(billboard).toContain("fetchPriority={priority ? 'high' : 'low'}");
    expect(billboard).toContain("loading={priority ? 'eager' : 'lazy'}");
  });

  test('o HTML conecta ao CDN dos pôsteres e das capas em alta', () => {
    const html = source('index.html');
    expect(html).toContain('https://image.tmdb.org');
    expect(html).toContain('https://images.metahub.space');
  });
});
