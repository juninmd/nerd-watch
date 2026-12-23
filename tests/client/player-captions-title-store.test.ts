import { describe, expect, test } from 'bun:test';
import { createCaptionPrefs, type KeyValueStore } from '../../src/client/player/player-captions-prefs.ts';
import {
  autoLanguageFor,
  CAPTION_BY_TITLE_KEY,
  createTitleCaptionStore,
  MAX_STORED_TITLES,
  titleCaptionKey,
} from '../../src/client/player/player-captions-title-store.ts';

const memory = (): KeyValueStore & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
};

describe('titleCaptionKey', () => {
  test('episódios da mesma série dividem a chave', () => {
    const ep1 = titleCaptionKey({ tmdbId: 42, mediaType: 'tv', season: 1, episode: 1 });
    const ep9 = titleCaptionKey({ tmdbId: 42, mediaType: 'tv', season: 2, episode: 9 });
    expect(ep1).toBe('tmdb:tv:42');
    expect(ep9).toBe(ep1);
  });

  test('filme e série com o mesmo id da TMDB não se misturam', () => {
    expect(titleCaptionKey({ tmdbId: 7, mediaType: 'movie' })).not.toBe(titleCaptionKey({ tmdbId: 7, mediaType: 'tv' }));
  });

  test('sem TMDB, usa IMDb, depois o item do Archive, depois o nome buscado', () => {
    expect(titleCaptionKey({ imdbId: 'tt0123456', season: 1, episode: 2 })).toBe('imdb:tt0123456');
    expect(titleCaptionKey({ archiveId: 'filme-antigo' })).toBe('archive:filme-antigo');
    expect(titleCaptionKey({ query: '  Maré Alta ' })).toBe('q:maré alta');
    expect(titleCaptionKey({})).toBeNull();
    expect(titleCaptionKey(null)).toBeNull();
  });
});

describe('createTitleCaptionStore', () => {
  test('guarda e lê a escolha por título', () => {
    const store = createTitleCaptionStore(memory());
    store.set('tmdb:tv:1', 'pt-BR');
    store.set('tmdb:tv:2', 'off');
    expect(store.get('tmdb:tv:1')).toBe('pt-BR');
    expect(store.get('tmdb:tv:2')).toBe('off');
    expect(store.get('tmdb:tv:3')).toBeNull();
    expect(store.get(null)).toBeNull();
  });

  test('recusa valor que não é idioma nem "off", e lixo no armazenamento não quebra', () => {
    const kv = memory();
    const store = createTitleCaptionStore(kv);
    store.set('k', '<script>');
    expect(store.get('k')).toBeNull();
    kv.setItem(CAPTION_BY_TITLE_KEY, '{quebrado');
    expect(store.get('k')).toBeNull();
    kv.setItem(CAPTION_BY_TITLE_KEY, JSON.stringify({ a: 'en', b: 3, c: 'xx yy' }));
    expect(store.get('a')).toBe('en');
    expect(store.get('b')).toBeNull();
    expect(store.get('c')).toBeNull();
  });

  test('tem teto: o título usado há mais tempo sai primeiro', () => {
    const kv = memory();
    const store = createTitleCaptionStore(kv);
    for (let i = 0; i <= MAX_STORED_TITLES; i++) store.set(`t${i}`, 'en');
    expect(store.get('t0')).toBeNull();
    expect(store.get(`t${MAX_STORED_TITLES}`)).toBe('en');
    expect(Object.keys(JSON.parse(kv.data.get(CAPTION_BY_TITLE_KEY) ?? '{}'))).toHaveLength(MAX_STORED_TITLES);
  });
});

describe('autoLanguageFor: a escolha do título vence a geral', () => {
  test('anime com legenda e série nacional sem: cada um abre do seu jeito', () => {
    const kv = memory();
    const prefs = createCaptionPrefs(kv);
    const byTitle = createTitleCaptionStore(kv);
    const anime = titleCaptionKey({ tmdbId: 100, mediaType: 'tv', season: 1, episode: 1 });
    const nacional = titleCaptionKey({ tmdbId: 200, mediaType: 'tv', season: 1, episode: 1 });
    // O que o player faz quando a pessoa escolhe no menu: grava a geral e a do título.
    prefs.setLanguage('pt-BR');
    prefs.setAutoOff(false);
    byTitle.set(anime, 'pt-BR');
    prefs.setAutoOff(true);
    byTitle.set(nacional, 'off');
    const general = () => prefs.autoLanguage('pt-BR');
    expect(general()).toBeNull();
    expect(autoLanguageFor(byTitle.get(titleCaptionKey({ tmdbId: 100, mediaType: 'tv', season: 1, episode: 2 })), general)).toBe('pt-BR');
    expect(autoLanguageFor(byTitle.get(titleCaptionKey({ tmdbId: 200, mediaType: 'tv', season: 1, episode: 2 })), general)).toBeNull();
  });

  test('título sem escolha segue a preferência geral, como antes', () => {
    expect(autoLanguageFor(null, () => 'en')).toBe('en');
    expect(autoLanguageFor(null, () => null)).toBeNull();
  });
});
