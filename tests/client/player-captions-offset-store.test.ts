import { describe, expect, test } from 'bun:test';
import {
  CAPTION_OFFSETS_KEY,
  createOffsetStore,
  MAX_STORED_OFFSETS,
  offsetKey,
} from '../../src/client/player/player-captions-offset-store.ts';
import { playerKeyAction } from '../../src/client/player/player-keys.ts';

const memory = () => {
  const data = new Map<string, string>();
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
};

describe('offsetKey: cada episódio tem a sua sincronia', () => {
  test('episódios da mesma série têm chaves diferentes', () => {
    const a = offsetKey({ tmdbId: 1, mediaType: 'tv', season: 1, episode: 1 });
    const b = offsetKey({ tmdbId: 1, mediaType: 'tv', season: 1, episode: 2 });
    expect(a).not.toBe(b);
  });
  test('sem identidade estável não há chave (nada é lembrado)', () => {
    expect(offsetKey(null)).toBeNull();
    expect(offsetKey({})).toBeNull();
    expect(offsetKey({ query: '   ' })).toBeNull();
  });
  test('busca por texto ignora caixa e espaços nas pontas', () => {
    expect(offsetKey({ query: ' Matrix ' })).toBe(offsetKey({ query: 'matrix' }));
  });
});

describe('createOffsetStore', () => {
  test('o ajuste volta na próxima abertura do mesmo título', () => {
    const store = createOffsetStore(memory());
    store.set('k', 1500);
    expect(store.get('k')).toBe(1500);
    expect(store.get('outro')).toBe(0);
  });
  test('zero apaga a entrada', () => {
    const mem = memory();
    const store = createOffsetStore(mem);
    store.set('k', 300);
    store.set('k', 0);
    expect(mem.data.get(CAPTION_OFFSETS_KEY)).toBe('{}');
  });
  test('lixo no armazenamento vira zero, sem quebrar o player', () => {
    for (const raw of ['{', '[1]', '"x"', '{"k":"a"}', '{"k":999999999}', '{"k":null}']) {
      const mem = memory();
      mem.data.set(CAPTION_OFFSETS_KEY, raw);
      expect(createOffsetStore(mem).get('k')).toBe(0);
    }
  });
  test('passa do teto: o título mais antigo sai', () => {
    const store = createOffsetStore(memory());
    for (let i = 0; i <= MAX_STORED_OFFSETS; i++) store.set(`k${i}`, 100);
    expect(store.get('k0')).toBe(0);
    expect(store.get(`k${MAX_STORED_OFFSETS}`)).toBe(100);
  });
  test('chave nula não grava', () => {
    const mem = memory();
    createOffsetStore(mem).set(null, 500);
    expect(mem.data.size).toBe(0);
  });
});

describe('teclas de atraso da legenda', () => {
  const press = (key: string, shiftKey = false) => ({ key, ctrlKey: false, metaKey: false, altKey: false, shiftKey });
  test.each([
    ['[', false, -100],
    [']', false, 100],
    ['z', false, -100],
    ['x', false, 100],
    ['{', true, -500],
    ['}', true, 500],
  ])('%s → %i ms', (key, shift, deltaMs) => {
    expect(playerKeyAction(press(key, shift))).toEqual({ kind: 'captionOffset', deltaMs });
  });
  test('Ctrl+Z não é atalho do player', () => {
    expect(playerKeyAction({ key: 'z', ctrlKey: true, metaKey: false, altKey: false, shiftKey: false })).toBeNull();
  });
});
