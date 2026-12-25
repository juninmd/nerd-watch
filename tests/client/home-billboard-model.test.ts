import { describe, expect, test } from 'bun:test';
import type { ArchiveMovieDto, LibraryItemDto } from '../../src/client/api/index.ts';
import { FEATURED_MAX, featuredItems } from '../../src/client/home/home-billboard-model.ts';
import { heroSlides } from '../../src/client/home/home-hero.ts';
import { playPath } from '../../src/client/player/episode-play-model.ts';
import { libraryItemPath, titlePath } from '../../src/client/ui/title-link.ts';

const item = (title: Partial<LibraryItemDto['title']> = {}): LibraryItemDto => ({
  id: 'l1',
  titleId: 't1',
  watchStatus: 'watching',
  rating: null,
  notes: null,
  currentSeason: 1,
  currentEpisode: 4,
  rewatchCount: 0,
  addedAt: '',
  updatedAt: '',
  title: { id: 't1', sourceId: '82', source: 'tvmaze', mediaType: 'tv', title: 'Neon Atlas', posterUrl: 'p.jpg', releaseDate: '2011-04-17', voteAverage: null, ...title },
});

const movie = (n: number): ArchiveMovieDto => ({
  identifier: `film-${n}`,
  title: `Filme ${n}`,
  overview: 'Curta de 1935.',
  year: '1935',
  thumbnailUrl: `thumb-${n}.jpg`,
  embedUrl: '',
  torrentUrl: '',
  detailsUrl: '',
});

describe('destaque do Início', () => {
  test('quem está em andamento vem antes do acervo: o destaque é o "continuar"', () => {
    const items = featuredItems(heroSlides([item()]), [movie(1)]);
    expect(items.map((i) => i.title)).toEqual(['Neon Atlas']);
    expect(items[0]?.facts).toEqual(['Série', '2011']);
  });

  test('com o próximo episódio conhecido, o botão principal toca e a ficha vira o segundo botão', () => {
    const slides = heroSlides([item({ backdropUrl: 'wide.jpg' })], new Map(), new Map([['t1', { season: 1, episode: 5 }]]));
    const [first] = featuredItems(slides, []);
    expect(first?.play).toEqual({ label: 'Continuar', path: playPath('tvmaze', '82', 1, 5) });
    expect(first?.details).toBe(libraryItemPath(item()));
    expect(first?.backdrop).toBe('wide.jpg');
  });

  test('sem episódio para tocar, um único botão abre a ficha (dois botões iriam ao mesmo lugar)', () => {
    const [first] = featuredItems(heroSlides([item()]), []);
    expect(first?.play.path).toBe(libraryItemPath(item()));
    expect(first?.details).toBeNull();
    // A ficha só lista fontes: prometer "Assistir" ali enganaria (reprovado na revisão).
    expect(first?.play.label).toBe('Ver fontes');
    // Sem arte larga, quem decide usar o pôster como cor de fundo é a tela: o modelo não finge que há arte.
    expect(first?.backdrop).toBeNull();
    expect(first?.poster).toBe('p.jpg');
  });

  test('item do Archive abre direto num player na ficha, então o rótulo é "Assistir"', () => {
    const [first] = featuredItems(heroSlides([item({ source: 'archive', sourceId: 'film-0', mediaType: 'movie' })]), []);
    expect(first?.play.label).toBe('Assistir');
  });

  test('sem nada em andamento, o acervo de domínio público ocupa o destaque, até o limite', () => {
    const items = featuredItems([], Array.from({ length: FEATURED_MAX + 5 }, (_, n) => movie(n)));
    expect(items).toHaveLength(FEATURED_MAX);
    expect(items[0]).toMatchObject({ kicker: 'Domínio público', synopsis: 'Curta de 1935.', play: { path: titlePath('archive', '_', 'film-0') } });
  });

  test('a sinopse guardada aparece no destaque; vazia ou ausente não deixa parágrafo em branco', () => {
    expect(featuredItems(heroSlides([item({ overview: ' Nove famílias. ' })]), [])[0]?.synopsis).toBe('Nove famílias.');
    expect(featuredItems(heroSlides([item({ overview: '  ' })]), [])[0]?.synopsis).toBeNull();
    expect(featuredItems(heroSlides([item()]), [])[0]?.synopsis).toBeNull();
  });

  test('a linha acima do título diz a novidade, o próximo episódio ou onde a pessoa parou, nessa ordem', () => {
    const next = new Map([['t1', { season: 1, episode: 5 }]]);
    const kicker = (slides: ReturnType<typeof heroSlides>) => featuredItems(slides, [])[0]?.kicker;
    expect(kicker(heroSlides([item()], new Map([['t1', 2]]), next))).toBe('2 episódios novos');
    expect(kicker(heroSlides([item()], new Map(), next))).toBe('Próximo: T1 · Ep 5');
    expect(kicker(heroSlides([item()]))).toBe('Você parou em T1 · Ep 4');
  });

  test('sem dados, destaque vazio (a tela mostra só o cabeçalho)', () => {
    expect(featuredItems([], [])).toEqual([]);
  });
});
