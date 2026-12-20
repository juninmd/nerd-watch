import { describe, expect, test } from 'bun:test';
import { canPreview, previewSrc, trailerRef } from '../../src/client/home/trailer-preview.ts';

const OK = { enabled: true, visible: true, reducedMotion: false, saveData: false, effectiveType: '4g' };

describe('prévia do trailer no destaque', () => {
  test('embed mudo em laço, só com chave no formato do YouTube', () => {
    const url = previewSrc('dQw4w9WgXcQ') ?? '';
    expect(url).toStartWith('https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?');
    expect(url).toContain('mute=1');
    expect(url).toContain('loop=1&playlist=dQw4w9WgXcQ');
    for (const bad of [null, undefined, '', 'a b', '../x', 'x'.repeat(40)]) expect(previewSrc(bad)).toBeNull();
  });

  test('respeita movimento reduzido, economia de dados, rede lenta, aba oculta e a escolha da pessoa', () => {
    expect(canPreview(OK)).toBe(true);
    expect(canPreview({ ...OK, effectiveType: undefined })).toBe(true);
    for (const off of [{ reducedMotion: true }, { saveData: true }, { effectiveType: '3g' }, { visible: false }, { enabled: false }])
      expect(canPreview({ ...OK, ...off })).toBe(false);
  });

  test('só título TMDB com id numérico tem trailer', () => {
    expect(trailerRef('tmdb', 'movie', '603')).toEqual({ mediaType: 'movie', id: '603' });
    expect(trailerRef('tvmaze', 'tv', '82')).toBeNull();
    expect(trailerRef('tmdb', 'tv', 'abc')).toBeNull();
    expect(trailerRef('tmdb', 'tv', '0')).toBeNull();
  });
});
