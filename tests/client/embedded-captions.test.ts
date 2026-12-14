import { describe, expect, test } from 'bun:test';
import { embeddedCaptionTracks } from '../../src/client/player/embedded-captions.ts';

describe('embeddedCaptionTracks', () => {
  const plan = {
    subtitleTracks: [
      { ordinal: 0, codec: 'subrip', language: 'por', text: true },
      { ordinal: 1, codec: 'hdmv_pgs_subtitle', language: 'spa', text: false },
      { ordinal: 2, codec: 'ass', language: null, text: true },
    ],
  };

  test('só trilhas de texto viram opção, com idioma BCP 47 para a preferência casar', () => {
    const tracks = embeddedCaptionTracks('c', 'm', plan);
    expect(tracks.map((t) => t.id)).toEqual(['embedded:0', 'embedded:2']);
    expect(tracks[0]?.lang).toBe('pt-BR');
    expect(tracks[0]?.detail).toContain('embutida');
  });

  test('trilha sem idioma ganha nome por posição e não casa preferência', () => {
    const t = embeddedCaptionTracks('c', 'm', plan)[1];
    expect(t?.label).toBe('Trilha 2');
    expect(t?.lang).toBeNull();
  });

  test('sem plano ou sem trilhas devolve lista vazia', () => {
    expect(embeddedCaptionTracks('c', 'm', null)).toEqual([]);
    expect(embeddedCaptionTracks('c', 'm', { subtitleTracks: [] })).toEqual([]);
  });

  test('códigos ISO 639-2 comuns (B e T) viram BCP 47 e o desconhecido passa como veio', () => {
    const tracks = embeddedCaptionTracks('c', 'm', {
      subtitleTracks: [
        { ordinal: 0, codec: 'subrip', language: 'chi', text: true },
        { ordinal: 1, codec: 'subrip', language: 'zho', text: true },
        { ordinal: 2, codec: 'subrip', language: 'xyz', text: true },
      ],
    });
    expect(tracks.map((t) => t.lang)).toEqual(['zh', 'zh', 'xyz']);
  });
});
