import { describe, expect, test } from 'bun:test';
import type { SearchResponse, SearchResultDto } from '../../src/client/api/catalog.ts';
import { pushRecent, RECENT_MAX } from '../../src/client/catalog/search-history.ts';
import { addPart, mergedResponse, startProgress } from '../../src/client/catalog/search-progress.ts';

const hit = (source: SearchResultDto['source'], id: string): SearchResultDto => ({
  source,
  sourceId: id,
  mediaType: 'tv',
  title: id,
  overview: '',
  posterUrl: null,
  releaseDate: null,
  voteAverage: null,
});
const res = (results: SearchResultDto[], tmdbEnabled = false): SearchResponse => ({ results, addonResults: [], tmdbEnabled });

describe('busca aos pedaços', () => {
  test('a grade segue a ordem das fontes, não a de chegada', () => {
    let p = startProgress();
    p = addPart(p, 'archive', res([hit('archive', 'a1')]));
    p = addPart(p, 'tmdb', res([hit('tmdb', 't1')], true));
    expect(mergedResponse(p).results.map((r) => r.sourceId)).toEqual(['t1', 'a1']);
    expect(mergedResponse(p).tmdbEnabled).toBe(true);
    expect(p.pending).toEqual(['tvmaze', 'anilist', 'addons']);
  });

  test('fonte que falha sai da espera e fica marcada', () => {
    const p = addPart(startProgress(), 'anilist', null);
    expect(p.pending).not.toContain('anilist');
    expect(p.failed).toEqual(['anilist']);
    expect(mergedResponse(p).results).toEqual([]);
  });
});

describe('buscas recentes', () => {
  test('a mais nova vai ao topo, sem duplicar por caixa, com limite', () => {
    expect(pushRecent(['dune', 'Frieren'], 'frieren')).toEqual(['frieren', 'dune']);
    expect(pushRecent(['a'], '   ')).toEqual(['a']);
    const many = Array.from({ length: 20 }, (_, i) => `q${i}`);
    expect(pushRecent(many, 'nova')).toHaveLength(RECENT_MAX);
  });
});

describe('mesmo título em duas fontes', () => {
  const dated = (source: SearchResultDto['source'], id: string, title: string, date: string | null, mediaType: 'movie' | 'tv' = 'tv'): SearchResultDto => ({
    ...hit(source, id),
    title,
    releaseDate: date,
    mediaType,
  });
  const merged = (...parts: Array<[Parameters<typeof addPart>[1], SearchResultDto[]]>) =>
    mergedResponse(parts.reduce((p, [s, r]) => addPart(p, s, res(r)), startProgress())).results.map((r) => `${r.source}:${r.sourceId}`);

  test('fica na fonte que vem primeiro na ordem fixa, mesmo com acento e pontuação diferentes', () => {
    expect(
      merged(
        ['anilist', [dated('anilist', '150103', 'Rick and Morty: The Anime', '2024-01-01')]],
        ['tvmaze', [dated('tvmaze', '62220', 'Rick and Morty — The Anime', '2024-05-01')]],
      ),
    ).toEqual(['tvmaze:62220']);
    expect(merged(['tvmaze', [dated('tvmaze', '1', 'Amélie', '2001-01-01')]], ['anilist', [dated('anilist', '2', 'Amelie', '2001-01-01')]])).toEqual(['tvmaze:1']);
  });
  test('ano ou tipo diferente não funde (refilmagem, série e filme homônimos)', () => {
    expect(merged(['tvmaze', [dated('tvmaze', '1', 'Dune', '1984-01-01'), dated('tvmaze', '2', 'Dune', '2021-01-01')]])).toEqual(['tvmaze:1', 'tvmaze:2']);
    expect(merged(['tvmaze', [dated('tvmaze', '1', 'Fargo', '2014-01-01', 'tv')]], ['tmdb', [dated('tmdb', '2', 'Fargo', '2014-01-01', 'movie')]])).toEqual(['tmdb:2', 'tvmaze:1']);
  });
  test('sem ano nada é fundido, e domínio público nunca se funde com catálogo', () => {
    expect(merged(['tvmaze', [dated('tvmaze', '1', 'Nosferatu', null)]], ['anilist', [dated('anilist', '2', 'Nosferatu', null)]])).toEqual(['tvmaze:1', 'anilist:2']);
    expect(merged(['tvmaze', [dated('tvmaze', '1', 'Nosferatu', '1922-01-01', 'movie')]], ['archive', [dated('archive', 'n', 'Nosferatu', '1922-01-01', 'movie')]])).toEqual(['tvmaze:1', 'archive:n']);
  });
});
