import { describe, expect, test } from 'bun:test';
import type { TvmazeMoreDto } from '../../src/client/api/index.ts';
import { backgroundOf, channelKind, episodeTypeTag, externalLinks, factsOf, groupCrew, metaByEpisode, seasonSummaryText, showAgenda, stampLabel } from '../../src/client/catalog/tvmaze-view.ts';
import { statusLabel } from '../../src/client/catalog/status-label.ts';

const person = (id: number, name: string, over: Record<string, unknown> = {}) => ({ id, name, imageUrl: null, country: null, birthday: null, deathday: null, gender: null, ...over });

const MORE = (over: Partial<TvmazeMoreDto> = {}): TvmazeMoreDto => ({
  type: 'Scripted', language: 'English', genres: ['Drama'], status: 'Running', runtimeMinutes: 60, premiered: '2013-06-24', ended: null,
  scheduleTime: '21:00', scheduleDays: ['Sunday'], weight: 90, updatedAt: null, channels: [], externals: { imdb: null, thetvdb: null, tvrage: null },
  akas: [], cast: [], crew: [], images: [], seasons: [], episodes: [], nextEpisode: null, previousEpisode: null,
  attribution: { name: 'TVmaze', url: 'https://www.tvmaze.com/' }, ...over,
});

describe('stampLabel', () => {
  const episode = (airstamp: string) => ({ airstamp, airdate: airstamp.slice(0, 10) }) as unknown as Parameters<typeof stampLabel>[0];

  test('episódio de outro ano mostra o ano; o deste ano não', () => {
    const now = new Date('2026-06-15T12:00:00Z');
    expect(stampLabel(episode('2013-09-29T12:00:00Z'), now)).toContain('2013');
    expect(stampLabel(episode('2026-06-20T12:00:00Z'), now)).not.toContain('2026');
  });
});

describe('tvmaze-view', () => {
  test('equipe vazia não gera grupos', () => {
    expect(groupCrew([])).toEqual([]);
  });

  test('equipe agrupa por função sem repetir a mesma pessoa', () => {
    const groups = groupCrew([
      { role: 'Creator', person: person(1, 'A') },
      { role: 'Creator', person: person(1, 'A') },
      { role: 'Producer', person: person(2, 'B') },
    ]);
    expect(groups).toEqual([
      { role: 'Creator', people: [person(1, 'A')] },
      { role: 'Producer', people: [person(2, 'B')] },
    ]);
  });

  // A prévia mostra só as primeiras funções: quem criou a série tem que estar nelas, não 20 produtores.
  test('criador e showrunner vêm antes das outras funções', () => {
    const groups = groupCrew([
      { role: 'Producer', person: person(2, 'B') },
      { role: 'Casting Director', person: person(3, 'C') },
      { role: 'Showrunner', person: person(4, 'D') },
      { role: 'Creator', person: person(1, 'A') },
    ]);
    expect(groups.map((g) => g.role)).toEqual(['Creator', 'Showrunner', 'Producer', 'Casting Director']);
  });

  test('ficha técnica omite campos vazios', () => {
    const labels = factsOf(MORE({ type: null, language: null, scheduleDays: [], scheduleTime: null })).map(([k]) => k);
    expect(labels).not.toContain('Tipo');
    expect(labels).not.toContain('Horário');
    expect(labels).toContain('Gêneros');
  });

  test('status em inglês da TVmaze e da TMDB aparece em português', () => {
    expect(statusLabel('Ended')).toBe('encerrado');
    expect(statusLabel('Returning Series')).toBe('em exibição');
    expect(statusLabel('Algo Novo')).toBe('Algo Novo');
    expect(statusLabel(null)).toBeNull();
    expect(factsOf(MORE({ status: 'Running' })).find(([k]) => k === 'Status')?.[1]).toBe('em exibição');
  });

  test('links externos só para ids presentes', () => {
    expect(externalLinks(MORE())).toEqual([]);
    const links = externalLinks(MORE({ externals: { imdb: 'tt0944947', thetvdb: 121361, tvrage: null } }));
    expect(links.map(([n]) => n)).toEqual(['IMDb', 'TheTVDB']);
    expect(links[0]?.[1]).toContain('imdb.com/title/tt0944947');
  });

  test('onde assistir distingue streaming de TV', () => {
    expect(channelKind({ web: false })).toBe('TV');
    expect(channelKind({ web: true })).toBe('streaming');
  });

  test('série encerrada sem próximo episódio não mostra aviso de agenda', () => {
    expect(showAgenda(MORE({ status: 'Ended' }))).toBe(false);
    expect(showAgenda(MORE({ status: 'Running' }))).toBe(true);
  });

  test('notas por episódio', () => {
    const meta = metaByEpisode([{ id: 1, season: 2, number: 3, name: 'x', airdate: null, airstamp: null, runtime: 50, rating: 8.64, type: 'regular', url: null, imageUrl: null }]);
    expect(meta.get('2:3')?.rating).toBe(8.64);
    expect(meta.get('9:9')).toBeUndefined();
  });

  test('tipo de episódio vira selo só quando não é comum', () => {
    expect(episodeTypeTag({ type: 'regular' })).toBeNull();
    expect(episodeTypeTag(undefined)).toBeNull();
    expect(episodeTypeTag({ type: 'significant_special' })).toBe('especial');
    expect(episodeTypeTag({ type: 'insignificant_special' })).toBe('extra');
  });

  test('linha da temporada junta só o que a TVmaze preencheu', () => {
    const seasons = [{ number: 1, name: null, episodeOrder: 25, premiereDate: '1998-09-21', endDate: null, imageUrl: null, summary: null, channel: 'CBS' }];
    const text = seasonSummaryText({ seasons }, 1);
    expect(text).toContain('25 episódios encomendados');
    expect(text).toContain('CBS');
    expect(text).not.toContain('final');
    expect(seasonSummaryText({ seasons }, 2)).toBe('');
  });
});

describe('backgroundOf', () => {
  const img = (type: string, url: string, main = false) => ({ type, main, url, thumbUrl: url, width: 1920, height: 1080 });
  test('usa a imagem larga principal; pôster e banner não entram', () => {
    const images = [img('poster', 'https://t.example/p.jpg', true), img('background', 'https://t.example/b1.jpg'), img('background', 'https://t.example/b2.jpg', true), img('banner', 'https://t.example/n.jpg')];
    expect(backgroundOf(images)).toBe('https://t.example/b2.jpg');
    // Sem principal, vale a primeira que a TVmaze lista.
    expect(backgroundOf(images.filter((i) => !i.main))).toBe('https://t.example/b1.jpg');
  });
  test('sem imagem larga (ou antes da segunda carga) devolve null e o hero usa o pôster', () => {
    expect(backgroundOf([img('poster', 'https://t.example/p.jpg')])).toBeNull();
    expect(backgroundOf([])).toBeNull();
    expect(backgroundOf(undefined)).toBeNull();
  });
});
