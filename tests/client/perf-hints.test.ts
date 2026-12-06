import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';

const source = (p: string): string => readFileSync(new URL(`../../src/client/${p}`, import.meta.url), 'utf8');

describe('dicas de performance do carregamento', () => {
  test('a página abre a conexão com o CDN dos pôsteres antes do primeiro cartão', () => {
    expect(source('index.html')).toContain('<link rel="preconnect" href="https://image.tmdb.org" crossorigin />');
  });
  test('o pré-aquecimento inclui a Biblioteca, destino frequente fora das 3 primeiras telas', () => {
    expect(source('app/routes.tsx')).toContain('PAGES.library]');
  });
});
