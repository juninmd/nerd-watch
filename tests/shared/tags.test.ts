import { describe, expect, test } from 'bun:test';
import { normalizeTags, parseStoredTags, parseTagInput, TAG_MAX_LEN, TAGS_PER_TITLE_MAX } from '../../src/shared/tags.ts';

describe('tags', () => {
  test('mesma tag escrita de jeitos diferentes vira uma só (o filtro não se divide)', () => {
    expect(parseTagInput(' Terror ,terror,  com   a família ,')).toEqual(['terror', 'com a família']);
  });
  test('ignora o que não é texto, vazio ou longo demais', () => {
    expect(normalizeTags(['ok', 1, null, '', 'x'.repeat(TAG_MAX_LEN + 1)])).toEqual(['ok']);
  });
  test('tem teto por título', () => {
    const many = Array.from({ length: 50 }, (_, i) => `t${i}`);
    expect(normalizeTags(many)).toHaveLength(TAGS_PER_TITLE_MAX);
  });
  test('coluna corrompida não derruba a lista', () => {
    expect(parseStoredTags(null)).toEqual([]);
    expect(parseStoredTags('{"a":1}')).toEqual([]);
    expect(parseStoredTags('não é json')).toEqual([]);
    expect(parseStoredTags('["Anime","anime"]')).toEqual(['anime']);
  });
});
