import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const read = (path: string): string => readFileSync(join(import.meta.dir, '../../', path), 'utf8');
const sonidoBase = read('node_modules/@juninmd/sonido/dist/css/base.css');
const appTokens = read('src/client/styles/tokens.css');

// Em forced-colors o sistema tira sombras e cores; o contorno de foco precisa virar cor do sistema para continuar visível.
// `.input:focus-visible { outline: none }` perdia o foco dos campos; o Sonido cuida dos componentes `sn-*`.
describe('foco em forced-colors', () => {
  const forced = sonidoBase.slice(sonidoBase.indexOf('@media (forced-colors:active)'));

  test('o Sonido mantém contorno de sistema no foco dos campos (input, select, textarea)', () => {
    expect(forced).toContain(':focus-visible');
    expect(forced).toMatch(/outline:\s*2px solid highlight/i);
    for (const tag of ['input', 'select', 'textarea']) expect(forced).toContain(tag);
  });

  test('o foco global do app (controles fora do Sonido) tem contorno, que o forced-colors transforma em cor do sistema', () => {
    expect(appTokens).toMatch(/:focus-visible\s*\{[^}]*outline:\s*2px solid/);
  });
});
