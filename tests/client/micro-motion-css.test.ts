import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const css = readFileSync(join(import.meta.dir, '../../src/client/styles/micro-motion.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const gate = css.indexOf('@media (prefers-reduced-motion: no-preference)');
const keyframe = (name: string): string => css.slice(css.indexOf(`@keyframes ${name} `)).split('\n}')[0] ?? '';

describe('microanimações', () => {
  test('quem pede menos movimento não recebe nenhuma: tudo fica sob no-preference', () => {
    expect(gate).toBeGreaterThan(0);
    expect(css.slice(0, gate)).not.toMatch(/\banimation|\btransition/);
    // Nada depois do bloco: a chave que o fecha é a última da folha.
    expect(css.slice(gate).match(/^}/gm)?.length).toBe(1);
    expect(css.trimEnd().endsWith('\n}')).toBe(true);
  });

  test('a entrada do cartão não desloca para baixo: isso criaria rolagem no trilho e prenderia a seta ↓ da TV', () => {
    expect(keyframe('nw-card-in')).toContain('scale');
    expect(keyframe('nw-card-in')).not.toMatch(/translate|transform/);
  });

  test('só anima propriedades que não refazem o layout', () => {
    const animated = [...css.slice(0, gate).matchAll(/^\s+([a-z-]+):/gm)].map((m) => m[1]);
    expect(new Set(animated)).toEqual(new Set(['opacity', 'scale', 'translate']));
  });
});
