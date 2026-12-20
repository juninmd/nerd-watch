import { describe, expect, test } from 'bun:test';
import type { ArchiveMovieDto, LibraryItemDto } from '../../src/client/api/index.ts';
import { heroSlides } from '../../src/client/home/home-hero.ts';
import { STAGE_MAX, shelfCounter, stageItems, stageResume } from '../../src/client/home/home-stage-model.ts';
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

describe('palco da home', () => {
  test('quem está em andamento vem antes do acervo: o palco é o "continuar"', () => {
    const items = stageItems(heroSlides([item()]), [movie(1)]);
    expect(items.map((i) => i.title)).toEqual(['Neon Atlas']);
    expect(items[0]?.year).toBe('2011');
  });

  test('com o próximo episódio conhecido, o botão principal toca e a ficha vira o segundo botão', () => {
    const slides = heroSlides([item({ backdropUrl: 'wide.jpg' })], new Map(), new Map([['t1', { season: 1, episode: 5 }]]));
    const [stage] = stageItems(slides, []);
    expect(stage?.play).toEqual({ label: 'Continuar', path: playPath('tvmaze', '82', 1, 5) });
    expect(stage?.details).toBe(libraryItemPath(item()));
    expect(stage?.backdrop).toBe('wide.jpg');
  });

  test('sem episódio para tocar, um único botão abre a ficha (dois botões iriam ao mesmo lugar)', () => {
    const [stage] = stageItems(heroSlides([item()]), []);
    expect(stage?.play.path).toBe(libraryItemPath(item()));
    expect(stage?.details).toBeNull();
    // A ficha só lista fontes: prometer "Assistir" ali enganaria (reprovado na revisão).
    expect(stage?.play.label).toBe('Ver fontes');
    // Sem arte larga, o pôster faz o fundo (o CSS desfoca quando os dois são iguais).
    expect(stage?.backdrop).toBe('p.jpg');
  });

  test('item do Archive abre direto num player na ficha, então o rótulo é "Assistir"', () => {
    const [stage] = stageItems(heroSlides([item({ source: 'archive', sourceId: 'film-0', mediaType: 'movie' })]), []);
    expect(stage?.play.label).toBe('Assistir');
  });

  test('sem nada em andamento, o acervo de domínio público ocupa o palco, até o limite', () => {
    const items = stageItems([], Array.from({ length: STAGE_MAX + 5 }, (_, n) => movie(n)));
    expect(items).toHaveLength(STAGE_MAX);
    expect(items[0]).toMatchObject({ kicker: 'Domínio público', logline: 'Curta de 1935.', play: { path: titlePath('archive', '_', 'film-0') } });
  });

  test('sem dados, palco vazio (a tela mostra só o cabeçalho)', () => {
    expect(stageItems([], [])).toEqual([]);
  });

  test('contador da prateleira tem zeros à esquerda e cresce com a lista', () => {
    expect(shelfCounter(0, 5)).toBe('01/05');
    expect(shelfCounter(9, 10)).toBe('10/10');
    expect(shelfCounter(4, 120)).toBe('005/120');
  });
});

describe('cartão continuar de onde parou', () => {
  const entry = (over: { duration?: number | null; route?: string; title?: string } = {}) => ({
    meta: { title: over.title ?? 'Breaking Bad', subtitle: 'T1 · Ep 5', poster: null, channelId: 'c1', messageId: 'm1', route: over.route },
    position: { duration: over.duration === undefined ? 3200 : over.duration },
    resumeAt: 1600,
  });

  test('usa o vídeo largado mais recente, com a fração vista e a rota salva', () => {
    expect(stageResume([entry({ route: '/play/tvmaze/169/1/5' }), entry({ title: 'Outro' })])).toMatchObject({
      title: 'Breaking Bad',
      fraction: 0.5,
      path: '/play/tvmaze/169/1/5',
    });
  });

  test('sem duração conhecida não inventa barra; registro antigo sem rota volta ao canal', () => {
    const resume = stageResume([entry({ duration: null, title: '  ' })]);
    expect(resume?.fraction).toBeNull();
    expect(resume?.title).toBe('Vídeo sem título');
    expect(resume?.path).toBe('/watch/c1/m1');
  });

  test('nada salvo, nada de cartão', () => {
    expect(stageResume([])).toBeNull();
  });
});
