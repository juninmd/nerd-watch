import { describe, expect, test } from 'bun:test';
import { markSecondary, SECOND_CUE_CLASS, secondChoice } from '../../src/client/player/player-captions-dual.ts';
import { preferredOption } from '../../src/client/player/player-captions-model.ts';
import { audibleSource } from '../../src/client/player/speech-listener.ts';
import { CAPTION_LANG_KEY, createCaptionPrefs, deviceCaptionLanguage, type KeyValueStore } from '../../src/client/player/player-captions-prefs.ts';

/**
 * Legendas automáticas: ligam sozinhas no idioma de quem assiste, respeitam quem desligou, e a segunda legenda
 * (estudo de idiomas) nunca repete o idioma da principal.
 */

const memory = (): KeyValueStore & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};

describe('deviceCaptionLanguage', () => {
  test.each([
    ['pt-BR', 'pt-BR'],
    ['pt-br', 'pt-BR'],
    ['pt-PT', 'pt'],
    ['en-US', 'en'],
    ['es', 'es'],
    ['', null],
    [null, null],
    ['not a language!', null],
  ])('%p → %p', (raw, expected) => {
    expect(deviceCaptionLanguage(raw)).toBe(expected);
  });
});

describe('autoLanguage', () => {
  test('sem escolha guardada, liga no idioma do aparelho (quem nunca abriu o menu já vê legenda)', () => {
    expect(createCaptionPrefs(memory()).autoLanguage('pt-BR')).toBe('pt-BR');
  });

  test('a escolha guardada vence o idioma do aparelho', () => {
    const store = memory();
    store.setItem(CAPTION_LANG_KEY, 'en');
    expect(createCaptionPrefs(store).autoLanguage('pt-BR')).toBe('en');
  });

  test('quem desligou a legenda não a vê voltar sozinha; escolher de novo religa', () => {
    const prefs = createCaptionPrefs(memory());
    prefs.setAutoOff(true);
    expect(prefs.autoLanguage('pt-BR')).toBeNull();
    prefs.setAutoOff(false);
    expect(prefs.autoLanguage('pt-BR')).toBe('pt-BR');
  });

  test('sincronia pela fala vem ligada e lembra quando desligam', () => {
    const prefs = createCaptionPrefs(memory());
    expect(prefs.speechSync()).toBe(true);
    prefs.setSpeechSync(false);
    expect(prefs.speechSync()).toBe(false);
  });

  test('segunda legenda guarda só código de idioma válido', () => {
    const prefs = createCaptionPrefs(memory());
    prefs.setSecondLanguage('en');
    expect(prefs.secondLanguage()).toBe('en');
    prefs.setSecondLanguage('<script>');
    expect(prefs.secondLanguage()).toBeNull();
    prefs.setSecondLanguage(null);
    expect(prefs.secondLanguage()).toBeNull();
  });
});

describe('preferredOption', () => {
  const options = [
    { id: 'en', code: 'en' },
    { id: 'pt', code: 'pt' },
    { id: 'br', code: 'pt-BR' },
  ];
  test('código exato primeiro', () => {
    expect(preferredOption(options, 'pt-BR')).toBe('br');
  });
  test('sem o exato, a mesma língua de outra região (melhor que nenhuma legenda)', () => {
    expect(preferredOption(options.slice(0, 2), 'pt-BR')).toBe('pt');
    expect(preferredOption([{ id: 'x', code: 'en-GB' }], 'en')).toBe('x');
  });
  test('outra língua não serve', () => {
    expect(preferredOption([{ id: 'en', code: 'en' }], 'es')).toBeNull();
  });
});

describe('markSecondary', () => {
  test('só o texto das falas ganha a classe; cabeçalho, número e tempo ficam iguais', () => {
    const vtt = 'WEBVTT\n\n1\n00:00:01.000 --> 00:00:02.000\nHello\nthere\n\n00:00:03.000 --> 00:00:04.000\nBye\n';
    expect(markSecondary(vtt)).toBe(
      `WEBVTT\n\n1\n00:00:01.000 --> 00:00:02.000\n<c.${SECOND_CUE_CLASS}>Hello</c>\n<c.${SECOND_CUE_CLASS}>there</c>\n\n00:00:03.000 --> 00:00:04.000\n<c.${SECOND_CUE_CLASS}>Bye</c>\n`,
    );
  });
  test('aceita fim de linha do Windows', () => {
    expect(markSecondary('WEBVTT\r\n\r\n00:00:01.000 --> 00:00:02.000\r\nOi\r\n')).toContain(`<c.${SECOND_CUE_CLASS}>Oi</c>`);
  });
});

describe('secondChoice', () => {
  const options = [
    { id: 'en', code: 'en' },
    { id: 'br', code: 'pt-BR' },
    { id: 'br2', code: 'pt-BR' },
  ];
  test('liga a do idioma guardado ao lado da principal', () => {
    expect(secondChoice(options, 'en', 'br')).toBe('en');
  });
  test('não repete o idioma da principal nem a própria principal', () => {
    expect(secondChoice(options, 'pt-BR', 'br')).toBeNull();
    expect(secondChoice(options, 'en', 'en')).toBeNull();
  });
  test('sem idioma guardado, não liga nada', () => {
    expect(secondChoice(options, null, 'br')).toBeNull();
  });
});

describe('audibleSource', () => {
  const origin = 'http://127.0.0.1:7799';
  test.each([
    ['/api/torrent/abc/0', true],
    ['http://127.0.0.1:7799/api/media/c/m/file', true],
    ['blob:http://127.0.0.1:7799/123', true],
    ['https://archive.org/download/x/x.mp4', false],
    ['', false],
  ])('%p ouvível=%p (vídeo de outro site sem CORS chega mudo à captura)', (src, expected) => {
    expect(audibleSource(src, origin)).toBe(expected);
  });
});
