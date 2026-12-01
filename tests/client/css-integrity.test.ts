import { describe, expect, test } from 'bun:test';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Integridade das folhas. Um `/*` sem fechamento transforma todas as regras seguintes em texto: foi assim que
 * `.tg-link` e `.torrent-stats` sumiram do CSS compilado sem nenhum erro de build.
 */
const stylesDir = join(import.meta.dir, '../../src/client/styles');
const files = readdirSync(stylesDir).filter((f) => f.endsWith('.css'));
const read = (file: string): string => readFileSync(join(stylesDir, file), 'utf8');
const stripComments = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '');

describe('comentários CSS', () => {
  for (const file of files) {
    test(`${file}: comentários abrem e fecham`, () => {
      const css = read(file);
      const open = css.match(/\/\*/g)?.length ?? 0;
      const close = css.match(/\*\//g)?.length ?? 0;
      expect(close).toBe(open);
    });

    test(`${file}: nenhum comentário engole o seletor da regra seguinte`, () => {
      // Sintoma do acidente: a linha abre comentário e termina em `{`, então o bloco seguinte vira texto.
      const swallowed = read(file)
        .split('\n')
        .filter((line) => /^\s*\/\*(?:(?!\*\/).)*\{\s*$/.test(line));
      expect(swallowed).toEqual([]);
    });

    test(`${file}: chaves de bloco balanceadas fora dos comentários`, () => {
      let depth = 0;
      for (const ch of stripComments(read(file))) {
        if (ch === '{') depth += 1;
        else if (ch === '}') depth -= 1;
        expect(depth).toBeGreaterThanOrEqual(0);
      }
      expect(depth).toBe(0);
    });
  }

  test('regras vizinhas continuam vivas depois do bloco removido', () => {
    // `.tg-link` era a regra apagada; `.torrent-stats` fica logo abaixo do trecho e serve de canário.
    expect(stripComments(read('components.css'))).toContain('.torrent-stats');
    expect(stripComments(read('views.css'))).toContain('.tg-link');
  });
});
