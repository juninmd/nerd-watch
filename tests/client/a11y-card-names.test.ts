import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const source = (file: string): string => readFileSync(join(import.meta.dir, '../../src/client', file), 'utf8');

describe('nome acessível coerente com o texto visível (WCAG 2.5.3)', () => {
  test('ListCard não sobrescreve o texto visível do link com aria-label divergente', () => {
    const code = source('lists/list-card.tsx');
    expect(code).not.toMatch(/<a[^>]*aria-label=/);
  });

  test('VideoCard não sobrescreve o texto visível do botão com aria-label e oculta a miniatura decorativa', () => {
    const code = source('channels/channel-card.tsx');
    expect(code).not.toMatch(/<Card[^>]*aria-label=/s);
    expect(code).toMatch(/<div aria-hidden="true">\s*<Artwork/);
  });
});
