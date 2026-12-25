import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = (name: string): string => readFileSync(join(import.meta.dir, `../../src/client/styles/${name}`), 'utf8');

// Biblioteca com milhares de títulos: sem estas regras cada tecla no filtro redesenhava a grade inteira (~2–3 s com 5000).
describe('orçamento de render da biblioteca', () => {
  test('cards fora da tela pulam layout e pintura, com tamanho reservado', () => {
    expect(css('screens.css')).toMatch(/#lib-list > \.poster-grid > \.poster-card \{[^}]*content-visibility: auto;[^}]*contain-intrinsic-size: auto/);
  });

  test('cards da biblioteca não têm animação de entrada: a grade grande não paga frames por item', () => {
    expect(css('screens.css')).not.toMatch(/\.grid > \.card[^{]*\{[^}]*animation:/);
  });
});
