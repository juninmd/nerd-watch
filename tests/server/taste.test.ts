import { describe, expect, test } from 'bun:test';
import { buildAffinity, MIN_SIGNALS, rankBacklog, signalFor } from '../../src/server/recommendations/taste.ts';
import type { LibraryItem } from '../../src/server/repo/library.ts';
import type { WatchStatus } from '../../src/server/types.ts';

let n = 0;
const it = (status: WatchStatus, rating: number | null, genres: string[] | null, name = `T${++n}`, vote = 0): LibraryItem =>
  ({
    id: `e${n}`, title_id: `t${n}`, watch_status: status, rating, notes: null, current_season: null, current_episode: null,
    rewatch_count: 0, tags: null, added_at: '', updated_at: '',
    title: { id: `t${n}`, source: 'tmdb', source_id: String(n), media_type: 'movie', title: name, genres: genres ? JSON.stringify(genres) : null, vote_average: vote },
  }) as unknown as LibraryItem;

describe('perfil de gosto local', () => {
  test('nota alta sobe, nota baixa e abandono descem, "quero ver" é só um palpite fraco', () => {
    expect(signalFor('watched', 10)).toBe(1);
    expect(signalFor('watched', 5)).toBe(0);
    expect(signalFor('watched', 2)).toBeLessThan(0);
    expect(signalFor('dropped', null)).toBeLessThan(0);
    // Em andamento sem nota conta como assistido sem nota: a pessoa escolheu começar.
    expect(signalFor('watching', null)).toBe(signalFor('watched', null));
  });

  test('"quero ver" nunca vira gosto: nem cria afinidade nem anula um abandono', () => {
    const base = [it('watched', 6, ['Drama']), it('watched', 6, ['Comédia']), it('watched', 6, ['Ação'])];
    // Um único Terror na fila não pode virar "gosta de Terror" depois da normalização.
    expect(rankBacklog([...base, it('want', null, ['Terror'])])).toEqual([]);
    // Vinte Terrors na fila não compensam dois abandonos.
    const dropped = [it('watched', 9, ['Drama']), it('watched', 9, ['Drama']), it('watched', 9, ['Drama']), it('dropped', null, ['Terror']), it('dropped', null, ['Terror'])];
    const queue = Array.from({ length: 20 }, () => it('want', null, ['Terror']));
    expect(buildAffinity([...dropped, ...queue]).get('Terror')).toBeLessThan(0);
    expect(rankBacklog([...dropped, ...queue])).toEqual([]);
  });

  test('poucos títulos avaliados não definem gosto (palpite com 2 filmes é ruído)', () => {
    const few = Array.from({ length: MIN_SIGNALS - 1 }, () => it('watched', 9, ['Drama']));
    expect(buildAffinity(few).size).toBe(0);
    expect(rankBacklog([...few, it('want', null, ['Drama'])])).toEqual([]);
  });

  test('sugere da fila o que combina com o gênero que a pessoa avalia bem, e cita o porquê', () => {
    const base = [it('watched', 9, ['Ficção', 'Drama']), it('watched', 10, ['Ficção']), it('watched', 8, ['Drama'])];
    const fit = it('want', null, ['Ficção', 'Terror'], 'Combina');
    const other = it('want', null, ['Terror'], 'Outro');
    const picks = rankBacklog([...base, fit, other]);
    expect(picks.map((p) => p.item.title.title)).toEqual(['Combina']);
    expect(picks[0]?.because).toBe('Ficção');
  });

  test('gênero que a pessoa abandona não é sugerido, mesmo com nota alta no catálogo', () => {
    const base = [it('watched', 9, ['Drama']), it('watched', 9, ['Drama']), it('watched', 8, ['Drama']), it('dropped', null, ['Terror']), it('dropped', null, ['Terror'])];
    const picks = rankBacklog([...base, it('want', null, ['Terror'], 'Hit de terror', 9.5), it('want', null, ['Drama'], 'Drama quieto', 6)]);
    expect(picks.map((p) => p.item.title.title)).toEqual(['Drama quieto']);
  });

  test('título sem gênero e fila vazia não quebram', () => {
    const base = [it('watched', 9, ['Drama']), it('watched', 9, ['Drama']), it('watched', 9, ['Drama'])];
    expect(rankBacklog([...base, it('want', null, null)])).toEqual([]);
    expect(rankBacklog([])).toEqual([]);
  });
});

describe('GET /api/recommendations/taste', () => {
  test('sem TMDB e sem avaliações suficientes devolve lista vazia, e com gosto formado traz o motivo', async () => {
    const { openDb, resetDbForTests, getDb } = await import('../../src/server/db/database.ts');
    const { upsertTitle } = await import('../../src/server/repo/titles.ts');
    const { upsertLibraryEntry } = await import('../../src/server/repo/library.ts');
    const { recommendationRoutes } = await import('../../src/server/routes/recommendations.ts');
    resetDbForTests(openDb(':memory:'));
    const db = await getDb();
    const add = (id: string, genres: string[], status: WatchStatus, rating: number | null) => {
      const t = upsertTitle(db, { source: 'tmdb', sourceId: id, mediaType: 'movie', title: `Filme ${id}`, overview: null, posterPath: null, backdropPath: null, releaseDate: null, voteAverage: null });
      db.run('UPDATE titles SET genres = ? WHERE id = ?', [JSON.stringify(genres), t.id]);
      upsertLibraryEntry(db, t.id, { watchStatus: status, rating });
    };
    expect(await (await recommendationRoutes.request('/taste')).json()).toEqual({ items: [] });
    for (const id of ['1', '2', '3']) add(id, ['Drama'], 'watched', 9);
    add('9', ['Drama'], 'want', null);
    const body = (await (await recommendationRoutes.request('/taste')).json()) as { items: Array<{ because: string; title: { title: string } }> };
    expect(body.items.map((i) => [i.title.title, i.because])).toEqual([['Filme 9', 'Drama']]);
  });
});
