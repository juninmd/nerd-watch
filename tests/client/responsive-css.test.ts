import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Guardas de responsividade. O cliente não tem DOM nos testes, então o contrato verificável é o das folhas:
 * grades que cedem em tela estreita, barra do player que quebra e viewport com área segura. As medidas reais
 * (320–2560 px) são conferidas no navegador antes do PR.
 */
const stylesDir = join(import.meta.dir, '../../src/client/styles');
const read = (file: string): string => readFileSync(join(stylesDir, file), 'utf8');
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

  test('faixa da semana: dias encolhem abaixo de 420 px em vez de estourar a agenda', () => {
    expect(read('calendar.css')).toMatch(
      /@media \(max-width: 420px\)[\s\S]*?\.week-strip \.sn-week__day\s*\{[^}]*min-width:\s*0/,
    );
  });
});

describe('casca e player em tela estreita', () => {
  test('dock do player vira duas linhas no celular (fechar e expandir ficam alcançáveis)', () => {
    const css = read('dock.css');
    expect(css).toMatch(/@media \(max-width: 880px\)[\s\S]*?\.dock-controls\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/);
    expect(css).toMatch(/@media \(max-width: 1120px\)[\s\S]*?\.dock-seek\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/);
  });

  test('dock acompanha a largura do menu em vez de cobrir o rodapé dele', () => {
    const css = read('dock.css');
    expect(css).toMatch(/\.dock\s*\{[^}]*left:\s*var\(--sidebar-w\)/);
  });

  test('controles do player quebram em vez de sair do palco (a fileira da barra não é nowrap)', () => {
    expect(source('player/player-page-controls.tsx')).not.toMatch(/wrap=\{false\}[^>]*className="pc-row"/);
  });

  test('o player e os próximos vídeos empilham antes de espremer o palco', () => {
    expect(read('watch.css')).toMatch(/@media \(max-width: 1260px\)[\s\S]*?\.watch\s*\{[^}]*grid-template-columns:\s*1fr/);
  });

  test('ações do cartão "continuar assistindo" têm 44 px no toque', () => {
    expect(read('watch.css')).toMatch(/@media \(pointer: coarse\)[\s\S]*?\.resume-actions \.sn-button\s*\{[^}]*min-width:\s*var\(--sn-hit\)/);
  });
});
