import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Guardas de responsividade. O cliente não tem DOM nos testes, então o contrato verificável é o das folhas:
 * grades que cedem em tela estreita, barra do player que quebra e viewport com área segura. As medidas reais
 * (320–2560 px) são conferidas no navegador antes do PR.
 */
const source = (file: string): string => readFileSync(join(import.meta.dir, '../../src/client', file), 'utf8');

describe('viewport', () => {
  const html = readFileSync(join(import.meta.dir, '../../src/client/index.html'), 'utf8');

  test('declara a largura do aparelho', () => {
    expect(html).toMatch(/name="viewport"[^>]*width=device-width/);
  });

  test('usa viewport-fit=cover para o padding de área segura valer no iOS', () => {
    expect(html).toMatch(/name="viewport"[^>]*viewport-fit=cover/);
  });
});

describe('grades que cedem em tela estreita', () => {
  test('conexões e importar: a grade usa o Grid do Sonido com trilho de 340 px, que cede em tela estreita', () => {
    expect(source('connections/connections-page.tsx')).toMatch(/<Grid min="340px"/);
    expect(source('connections/data-page.tsx')).toMatch(/<Grid min="340px"/);
  });

  test('grade de pôsteres: usa o Grid do Sonido, cujo trilho mínimo cede quando não cabe', () => {
    expect(source('library/library-grid.tsx')).toMatch(/<Grid min="9rem"/);
  });

  test('grade de vídeos do canal: usa o Grid do Sonido, cujo trilho mínimo cede quando não cabe', () => {
    const channelVideos = readFileSync(join(import.meta.dir, '../../src/client/channels/channel-videos.tsx'), 'utf8');
    expect(channelVideos).toMatch(/<Grid min="\d+px"/);
    const sonidoGrid = readFileSync(join(import.meta.dir, '../../node_modules/@juninmd/sonido/src/components/Grid/Grid.css'), 'utf8');
    expect(sonidoGrid).toMatch(/minmax\(min\(100%,\s*var\(--sn-grid-min\)\),\s*1fr\)/);
  });

  test('listas: a grade de cartões cede no celular (Grid do Sonido, mínimo de 9.5rem)', () => {
    expect(source('lists/lists-page.tsx')).toMatch(/<Grid min="9\.5rem"/);
  });

  test('listas: a linha do item quebra no celular, e as ações descem em vez de espremer o título', () => {
    expect(source('lists/list-detail-page.tsx')).toMatch(/<Stack direction="row" gap="md" align="center" justify="between">/);
  });
});

describe('casca e player em tela estreita', () => {
  test('dock do player vira duas linhas no celular (fechar e expandir ficam alcançáveis)', () => {
    const dock = source('player/player-dock-bar.tsx');
    expect(dock).toMatch(/max-\[880px\]:col-span-full max-\[880px\]:order-1/);
    expect(dock).toMatch(/max-\[1120px\]:col-span-full/);
    expect(dock).toMatch(/max-\[1120px\]:order-1/);
  });

  test('dock usa o espaço ocupado pelo menu e pelas abas móveis apenas quando aparecem', () => {
    const dock = source('player/player-dock-bar.tsx');
    const layout = source('styles/layout.css');
    expect(dock).toContain('left-[var(--nw-dock-start)]');
    expect(dock).toContain('bottom-[var(--nw-tabs-inset)]');
    expect(layout).toContain('--nw-dock-start: 0px');
    expect(layout).toContain('#app:has(.shell-sidebar[data-compact="true"])');
    expect(layout).toContain('#app:has(.shell-quick-nav)');
  });

  test('controles do player quebram em vez de sair do palco (a fileira da barra não é nowrap)', () => {
    expect(source('player/player-page-controls.tsx')).not.toMatch(/wrap=\{false\}/);
  });

  test('o player e os próximos vídeos empilham antes de espremer o palco', () => {
    expect(source('player/watch-page.tsx')).toMatch(/max-\[1260px\]:grid-cols-\[1fr\]/);
    expect(source('player/episode-play-page.tsx')).toMatch(/max-\[1260px\]:grid-cols-\[1fr\]/);
  });

  test('ações do cartão "continuar assistindo" têm 44 px no toque', () => {
    expect(source('player/continue-watching.tsx')).toMatch(/pointer-coarse:\[&_\.sn-button\]:min-h-\[var\(--sn-hit\)\]/);
    expect(source('player/continue-watching.tsx')).toMatch(/pointer-coarse:\[&_\.sn-button\]:min-w-\[var\(--sn-hit\)\]/);
  });

  test('esqueletos e trilhos do carrossel contêm spans visually-hidden sem criar rolagem horizontal', () => {
    const css = source('styles/screens.css');
    expect(css).toMatch(/\.sn-carousel__rail,\s*\.sn-skeleton\s*\{\s*position:\s*relative;/);
  });

  test('URLs em accordions e identificadores longos em pôsteres quebram linha sem cortar', () => {
    const css = source('styles/screens.css');
    expect(css).toMatch(/\.sn-accordion__inner\s*\{\s*overflow-wrap:\s*anywhere;/);
    expect(css).toMatch(/\.sn-poster-card__title\s*\{\s*overflow-wrap:\s*anywhere;/);
  });

  test('cartão de addon no Início estica o título para truncar dentro do padding', () => {
    expect(source('home/home-sections.tsx')).toMatch(/<Stack gap="xs" align="stretch">/);
  });
});
