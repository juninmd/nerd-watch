import { beforeEach, describe, expect, test } from 'bun:test';
import { hasHiddenGenre, isHiddenType, readHideRules, saveHideRules } from '../../src/client/app/hide-rules.ts';

const store = new Map<string, string>();
globalThis.localStorage = {
  getItem: (k: string) => store.get(k) ?? null,
  setItem: (k: string, v: string) => void store.set(k, v),
  clear: () => store.clear(),
} as Storage;

describe('regras para esconder', () => {
  beforeEach(() => store.clear());

  test('sem regra, nada some', () => {
    const r = readHideRules();
    expect(hasHiddenGenre(['Reality'], r)).toBe(false);
    expect(isHiddenType('movie', r)).toBe(false);
  });

  test('gênero escondido some mesmo escrito de outro jeito; o resto fica', () => {
    saveHideRules({ genres: [' Reality '], types: ['tv'] });
    const r = readHideRules();
    expect(hasHiddenGenre(['Drama', 'reality'], r)).toBe(true);
    expect(hasHiddenGenre(['Drama'], r)).toBe(false);
    expect(hasHiddenGenre(undefined, r)).toBe(false);
    expect(isHiddenType('tv', r)).toBe(true);
  });

  test('storage corrompido volta ao padrão', () => {
    store.set('nw.hide.rules', '{"genres":"x","types":[1]}');
    expect(readHideRules()).toEqual({ genres: [], types: [] });
    store.set('nw.hide.rules', 'nope');
    expect(readHideRules()).toEqual({ genres: [], types: [] });
  });
});
