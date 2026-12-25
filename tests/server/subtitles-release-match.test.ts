import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { setAddonFetch } from '../../src/server/providers/stremio/client.ts';
import { extraSegment, releaseScore, sanitizeExtra } from '../../src/server/providers/subtitles/release-match.ts';
import { fetchAddonSubtitles } from '../../src/server/providers/subtitles/stremio-addon.ts';
import { setHostResolver } from '../../src/server/subtitles/load.ts';

describe('sanitizeExtra: o que o cliente manda não chega cru ao addon', () => {
  test('tira caracteres de controle e limita o tamanho do nome', () => {
    const out = sanitizeExtra({ filename: `a\r\nb${'x'.repeat(500)}`, videoSize: 10 });
    expect(out?.filename).not.toMatch(/[\r\n]/);
    expect(out?.filename?.length).toBe(300);
  });
  test('corte no limite não deixa surrogate solto (encodeURIComponent lançaria URIError)', () => {
    const out = sanitizeExtra({ filename: `${'a'.repeat(299)}😀😀` });
    expect(() => extraSegment(out)).not.toThrow();
    expect(sanitizeExtra({ filename: 'x\ud800y' })?.filename).toBe('x\ufffdy');
  });
  test.each([[-1], [0], [1.5], [Number.NaN], ['9'], [1e15]])('videoSize %p é descartado', (videoSize) => {
    expect(sanitizeExtra({ videoSize })).toBeUndefined();
  });
  test('sem nada útil devolve undefined (a URL fica igual à de antes)', () => {
    expect(sanitizeExtra({})).toBeUndefined();
    expect(sanitizeExtra({ filename: '   ' })).toBeUndefined();
  });
});

describe('extraSegment', () => {
  test('codifica o nome, para & e / não virarem outro parâmetro ou caminho', () => {
    expect(extraSegment({ filename: 'a&b/c.mkv', videoSize: 5 })).toBe('filename=a%26b%2Fc.mkv&videoSize=5');
  });
  test('sem extras é vazio', () => {
    expect(extraSegment(undefined)).toBe('');
  });
});

describe('releaseScore: a legenda do mesmo release sincroniza', () => {
  const file = 'The.Matrix.1999.1080p.BluRay.x264-SPARKS.mkv';
  test('release igual pontua mais que release de outra fonte', () => {
    const same = releaseScore(file, 'The Matrix 1999 1080p BluRay x264 SPARKS');
    const other = releaseScore(file, 'The Matrix 1999 720p WEB-DL x265 YTS');
    expect(same).toBeGreaterThan(other);
    expect(same).toBe(1);
  });
  test('sem nome de arquivo ou release não há preferência', () => {
    expect(releaseScore(undefined, 'x264')).toBe(0);
    expect(releaseScore(file, '')).toBe(0);
  });
});

describe('fetchAddonSubtitles com extras', () => {
  beforeEach(() => setHostResolver(async () => ['203.0.113.20']));
  afterEach(() => {
    setAddonFetch();
    setHostResolver();
  });
  test('os extras vão no último segmento do caminho; sem extras a URL não muda', async () => {
    const urls: string[] = [];
    setAddonFetch(async (url) => {
      urls.push(url);
      return new Response('{"subtitles":[]}');
    });
    await fetchAddonSubtitles('https://subs-extra.example.com/a1', 'series', 'tt1234567:1:2', { filename: 'x y.mkv', videoSize: 9 });
    await fetchAddonSubtitles('https://subs-extra.example.com/a2', 'movie', 'tt1234567');
    expect(urls[0]).toBe('https://subs-extra.example.com/a1/subtitles/series/tt1234567%3A1%3A2/filename=x%20y.mkv&videoSize=9.json');
    expect(urls[1]).toBe('https://subs-extra.example.com/a2/subtitles/movie/tt1234567.json');
  });
});
