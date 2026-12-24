import { describe, expect, test } from 'bun:test';
import { canonicalPath, ROUTES, resolveRoute } from '../../src/client/app/routes.tsx';

const idOf = (path: string): string | null => resolveRoute(path)?.def.id ?? null;

describe('resolveRoute', () => {
  test('cada caminho fixo cai na sua tela', () => {
    const fixed: Record<string, string> = {
      '/': 'home',
      '/search': 'search',
      '/library': 'library',
      '/lists': 'lists',
      '/agenda': 'calendar',
      '/stats': 'stats',
      '/sessao': 'session',
      '/public-domain': 'publicDomain',
      '/telegram': 'channels',
      '/connections': 'connections',
      '/credentials': 'credentials',
      '/addons': 'addons',
      '/descobrir': 'discover',
    };
    for (const [path, id] of Object.entries(fixed)) expect(idOf(path)).toBe(id);
  });

  test('rotas com parâmetro devolvem os grupos na ordem', () => {
    expect(resolveRoute('/title/tmdb/tv/1399')).toMatchObject({ def: { id: 'title' }, params: ['tmdb', 'tv', '1399'] });
    expect(resolveRoute('/title/manual/movie/6f1c')?.params).toEqual(['manual', 'movie', '6f1c']);
    expect(resolveRoute('/title/archive/_/night_of_the_living_dead')?.params).toEqual(['archive', '_', 'night_of_the_living_dead']);
    expect(resolveRoute('/telegram/abc%20def')).toMatchObject({ def: { id: 'channel' }, params: ['abc%20def'] });
    expect(resolveRoute('/play/tvmaze/552/1/4')).toMatchObject({ def: { id: 'play' }, params: ['tvmaze', '552', '1', '4'] });
    // Só fontes com player dedicado e ids numéricos: o resto não abre a tela.
    expect(idOf('/play/archive/552/1/4')).toBeNull();
    expect(idOf('/play/tmdb/abc/1/4')).toBeNull();
    expect(resolveRoute('/lists/minha-lista')).toMatchObject({ def: { id: 'listDetail' }, params: ['minha-lista'] });
    expect(resolveRoute('/watch/canal-1/42')).toMatchObject({ def: { id: 'watch' }, params: ['canal-1', '42'] });
    expect(idOf('/watch/canal-1/start')).toBe('watch');
    expect(resolveRoute('/addons/abc')).toMatchObject({ def: { id: 'addonBrowse' }, params: ['abc'] });
    expect(resolveRoute('/addons/abc/movie/tt1%3A1%3A2')).toMatchObject({ def: { id: 'addonItem' }, params: ['abc', 'movie', 'tt1%3A1%3A2'] });
    expect(resolveRoute('/person/tvmaze/14072')).toMatchObject({ def: { id: 'tvmazePerson' }, params: ['14072'] });
    expect(resolveRoute('/person/tvmaze/abc')).toBeNull();
    expect(resolveRoute('/commons/File%3AX.webm')).toMatchObject({ def: { id: 'commons' }, params: ['File%3AX.webm'] });
    expect(resolveRoute('/nasa/Artemis%20Origins')).toMatchObject({ def: { id: 'nasa' }, params: ['Artemis%20Origins'] });
  });

  test('caminho desconhecido ou malformado não casa com nada', () => {
    for (const path of ['/nada', '/title/outra/tv/1', '/title/tmdb/serie/1', '/watch/canal/abc', '/lists/a/b', '/library/x', '']) {
      expect(idOf(path)).toBeNull();
    }
  });

  test('parâmetro com % solto é página não encontrada, não uma exceção na tela', () => {
    for (const path of ['/title/tvmaze/tv/%E0%A4%A', '/lists/100%', '/telegram/%', '/addons/a/movie/%zz']) {
      expect(idOf(path)).toBeNull();
    }
    expect(idOf('/lists/100%25')).toBe('listDetail');
  });

  test('cada tela aparece uma vez na tabela', () => {
    const ids = ROUTES.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('canonicalPath', () => {
  test('rotas antigas apontam para as novas; o resto passa direto', () => {
    expect(canonicalPath('/my-list')).toBe('/library');
    expect(canonicalPath('/calendar')).toBe('/agenda');
    expect(canonicalPath('/stats')).toBe('/stats');
  });
});
