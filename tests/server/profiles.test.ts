import type { Database } from 'bun:sqlite';
import { beforeEach, describe, expect, test } from 'bun:test';
import { Hono } from 'hono';
import { getDb, openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { withProfile } from '../../src/server/profiles/context.ts';
import { exportBackup, importBackup, validateBackup } from '../../src/server/repo/backup.ts';
import { listLibraryHistory } from '../../src/server/repo/library-history.ts';
import { getLibraryEntryByTitle, listLibrary, upsertLibraryEntry } from '../../src/server/repo/library.ts';
import { listPlaybackEntries, upsertPlaybackEntry } from '../../src/server/repo/playback.ts';
import { MAX_PROFILES, createProfile, deleteProfile, listProfileRows } from '../../src/server/repo/profiles.ts';
import { upsertTitle } from '../../src/server/repo/titles.ts';
import { libraryRoutes } from '../../src/server/routes/library.ts';
import { PROFILE_GONE, profileScope, profilesRoutes } from '../../src/server/routes/profiles.ts';
import { withTempDb } from '../helpers/temp-db.ts';
import { runNotifyTick } from '../../src/server/notify/tick.ts';
import type { NotifySink } from '../../src/server/notify/sinks.ts';
import { replaceEpisodes, upsertSeason } from '../../src/server/repo/titles.ts';
import { calendarIcsRoutes } from '../../src/server/routes/calendar.ts';
import { traktRoutes } from '../../src/server/routes/trakt.ts';

let db: Database;

beforeEach(() => {
  db = openDb(':memory:');
  resetDbForTests(db);
});

const movie = (id: string, title = `Filme ${id}`) => upsertTitle(db, { source: 'tmdb', sourceId: id, mediaType: 'movie', title });
const json = (method: string, body: unknown) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const position = (key: string, seconds: number, at = Date.now()) => ({ key, seconds, duration: 3600, at, done: false, meta: null });
const page = { limit: 50, offset: 0 };

describe('migração para perfis', () => {
  test('banco de antes dos perfis: tudo que existia fica com o perfil principal, sem perder nada', () => {
    withTempDb('nerd-watch-prof-', (path) => {
      const legacy = openDb(path);
      const t = upsertTitle(legacy, { source: 'tmdb', sourceId: '1', mediaType: 'movie', title: 'Antigo' });
      upsertLibraryEntry(legacy, t.id, { watchStatus: 'watched', rating: 8 });
      upsertPlaybackEntry(legacy, position('video:1', 120, 1000));
      // Volta o banco para o formato antigo: tabelas sem `profile_id` e sem a tabela de perfis.
      legacy.exec(`
        PRAGMA foreign_keys = OFF;
        CREATE TABLE le_old AS SELECT id, title_id, watch_status, rating, notes, current_season, current_episode, rewatch_count, tags, added_at, updated_at FROM library_entries;
        DROP TABLE library_entries;
        CREATE TABLE library_entries (id TEXT PRIMARY KEY, title_id TEXT NOT NULL UNIQUE REFERENCES titles(id) ON DELETE CASCADE,
          watch_status TEXT NOT NULL, rating INTEGER, notes TEXT, current_season INTEGER, current_episode INTEGER,
          rewatch_count INTEGER NOT NULL DEFAULT 0, tags TEXT, added_at TEXT NOT NULL, updated_at TEXT NOT NULL);
        INSERT INTO library_entries SELECT * FROM le_old; DROP TABLE le_old;
        CREATE TABLE pp_old AS SELECT key, seconds, duration, at, done, meta FROM playback_positions;
        DROP TABLE playback_positions;
        CREATE TABLE playback_positions (key TEXT PRIMARY KEY, seconds REAL NOT NULL, duration REAL, at INTEGER NOT NULL, done INTEGER NOT NULL DEFAULT 0, meta TEXT);
        INSERT INTO playback_positions SELECT * FROM pp_old; DROP TABLE pp_old;
        DROP INDEX idx_library_history_profile;
        ALTER TABLE library_history DROP COLUMN profile_id;
        DROP TABLE profiles;
      `);
      legacy.close();

      const migrated = openDb(path);
      expect(listProfileRows(migrated).map((p) => p.id)).toEqual(['default']);
      expect(migrated.query<{ profile_id: string; rating: number }, []>('SELECT profile_id, rating FROM library_entries').get()).toEqual({ profile_id: 'default', rating: 8 });
      expect(listPlaybackEntries(migrated, 10, 0).map((p) => [p.key, p.seconds])).toEqual([['video:1', 120]]);
      expect(migrated.query<{ n: number }, []>("SELECT COUNT(*) n FROM library_history WHERE profile_id = 'default'").get()?.n).toBeGreaterThan(0);
      migrated.close();
      // Reabrir não refaz nada nem duplica.
      const again = openDb(path);
      expect(again.query<{ n: number }, []>('SELECT COUNT(*) n FROM library_entries').get()?.n).toBe(1);
      again.close();
    });
  });
});

describe('cada pessoa tem a própria lista, histórico e posições', () => {
  test('o mesmo título com status diferente para dois perfis, sem um ver o do outro', () => {
    const ana = createProfile(db, { name: 'Ana' });
    const t = movie('10');
    upsertLibraryEntry(db, t.id, { watchStatus: 'watched', rating: 9 });
    withProfile(ana.id, () => upsertLibraryEntry(db, t.id, { watchStatus: 'want' }));

    expect(getLibraryEntryByTitle(db, t.id)?.watch_status).toBe('watched');
    withProfile(ana.id, () => {
      expect(getLibraryEntryByTitle(db, t.id)?.watch_status).toBe('want');
      expect(listLibrary(db).map((i) => i.watch_status)).toEqual(['want']);
      expect(listLibraryHistory(db, t.id, page).items.map((h) => h.kind)).toEqual(['added']);
    });
    expect(listLibrary(db)).toHaveLength(1);
  });

  test('"continuar assistindo" é por pessoa: o mesmo vídeo para em pontos diferentes', () => {
    const ana = createProfile(db, { name: 'Ana' });
    upsertPlaybackEntry(db, position('video:x', 300));
    withProfile(ana.id, () => upsertPlaybackEntry(db, position('video:x', 45)));
    expect(listPlaybackEntries(db, 10, 0)[0]?.seconds).toBe(300);
    withProfile(ana.id, () => expect(listPlaybackEntries(db, 10, 0)[0]?.seconds).toBe(45));
  });

  test('apagar um perfil leva a lista, o histórico e as posições dele, e só deles', () => {
    const ana = createProfile(db, { name: 'Ana' });
    const t = movie('11');
    upsertLibraryEntry(db, t.id, { watchStatus: 'watching' });
    withProfile(ana.id, () => {
      upsertLibraryEntry(db, t.id, { watchStatus: 'watched' });
      upsertPlaybackEntry(db, position('video:y', 10));
    });
    expect(deleteProfile(db, ana.id)).toBe(true);
    const count = (table: string) => db.query<{ n: number }, [string]>(`SELECT COUNT(*) n FROM ${table} WHERE profile_id = ?`).get(ana.id)?.n;
    expect([count('library_entries'), count('library_history'), count('playback_positions')]).toEqual([0, 0, 0]);
    expect(getLibraryEntryByTitle(db, t.id)?.watch_status).toBe('watching');
    expect(deleteProfile(db, 'default')).toBe(false);
  });

  test('limite de perfis por casa', () => {
    for (let i = 1; i < MAX_PROFILES; i++) createProfile(db, { name: `P${i}` });
    expect(() => createProfile(db, { name: 'Sobra' })).toThrow();
  });
});

describe('backup da casa toda', () => {
  test('exporta e restaura os perfis com a lista e as posições de cada um', () => {
    const ana = createProfile(db, { name: 'Ana' });
    const t = movie('20');
    upsertLibraryEntry(db, t.id, { watchStatus: 'watched' });
    withProfile(ana.id, () => {
      upsertLibraryEntry(db, t.id, { watchStatus: 'want' });
      upsertPlaybackEntry(db, position('video:z', 77));
    });
    const dump = validateBackup(JSON.parse(JSON.stringify(exportBackup(db))));

    const fresh = openDb(':memory:');
    importBackup(fresh, dump);
    expect(listProfileRows(fresh).map((p) => [p.id, p.name])).toEqual([
      ['default', 'Principal'],
      [ana.id, 'Ana'],
    ]);
    const restored = fresh.query<{ id: string }, []>('SELECT id FROM titles').get()?.id as string;
    expect(getLibraryEntryByTitle(fresh, restored)?.watch_status).toBe('watched');
    withProfile(ana.id, () => {
      expect(getLibraryEntryByTitle(fresh, restored)?.watch_status).toBe('want');
      expect(listPlaybackEntries(fresh, 10, 0).map((p) => p.seconds)).toEqual([77]);
    });
    // Backup com perfil malformado (nome com controle, cor desconhecida, perfis demais) é recusado inteiro.
    for (const profiles of [[{ ...dump.profiles?.[1], name: 'a\nb' }], [{ ...dump.profiles?.[1], name: '' }], Array.from({ length: 6 }, (_, i) => ({ id: `p${i}`, name: 'x', created_at: 'x' }))]) {
      expect(() => validateBackup({ ...dump, profiles })).toThrow();
    }
    // Reimportar o mesmo backup não duplica nada.
    importBackup(fresh, dump);
    expect(fresh.query<{ n: number }, []>('SELECT COUNT(*) n FROM library_entries').get()?.n).toBe(2);
  });
});

describe('/api/profiles e o cabeçalho X-NW-Profile', () => {
  const app = new Hono();
  app.use('/api/*', profileScope);
  app.route('/api/profiles', profilesRoutes);
  app.route('/api/library', libraryRoutes);
  const as = (profile: string | null, path: string, init: RequestInit = {}) =>
    app.request(path, { ...init, headers: { ...(init.headers as Record<string, string>), ...(profile ? { 'X-NW-Profile': profile } : {}) } });

  test('cria, renomeia e apaga; o principal não sai', async () => {
    const created = await as(null, '/api/profiles', json('POST', { name: '  Bia ' }));
    expect(created.status).toBe(201);
    const bia = (await created.json()) as { id: string; name: string; main: boolean };
    expect(bia).toMatchObject({ name: 'Bia', main: false });
    expect((await as(null, `/api/profiles/${bia.id}`, json('PATCH', { name: 'Beatriz' }))).status).toBe(200);
    const list = (await (await as(null, '/api/profiles')).json()) as { items: Array<{ name: string; main: boolean }> };
    expect(list.items.map((p) => [p.name, p.main])).toEqual([
      ['Principal', true],
      ['Beatriz', false],
    ]);
    expect((await as(null, '/api/profiles/default', { method: 'DELETE' })).status).toBe(400);
    expect((await as(null, `/api/profiles/${bia.id}`, { method: 'DELETE' })).status).toBe(204);
    expect((await as(null, `/api/profiles/${bia.id}`, { method: 'DELETE' })).status).toBe(404);
  });

  test('recusa nome vazio, longo, com controle, não-texto e campo desconhecido', async () => {
    for (const body of [{ name: '' }, { name: 'a'.repeat(31) }, { name: 'a\nb' }, { name: 7 }, { name: 'ok', admin: true }]) {
      expect((await as(null, '/api/profiles', json('POST', body))).status).toBe(400);
    }
    expect(listProfileRows(await getDb())).toHaveLength(1);
  });

  test('a biblioteca responde pelo perfil do cabeçalho', async () => {
    const ana = createProfile(db, { name: 'Ana' });
    const t = movie('30');
    withProfile(ana.id, () => upsertLibraryEntry(db, t.id, { watchStatus: 'want' }));
    const items = async (p: string | null) => ((await (await as(p, '/api/library')).json()) as { items: unknown[] }).items.length;
    expect(await items(null)).toBe(0);
    expect(await items('default')).toBe(0);
    expect(await items(ana.id)).toBe(1);
  });

  test('perfil apagado ou cabeçalho malformado é 409, nunca grava em outra pessoa', async () => {
    for (const bad of ['sumiu', 'NAO VALE', '../x']) {
      const res = await as(bad, '/api/library');
      expect(res.status).toBe(409);
      expect(((await res.json()) as { code: string }).code).toBe(PROFILE_GONE);
    }
    // A lista de perfis continua respondendo, para o aparelho se recuperar.
    expect((await as('sumiu', '/api/profiles')).status).toBe(200);
  });
});

describe('o que roda sem ninguém pedindo', () => {
  const seriesAiring = (id: string, title: string, airDate: string) => {
    const t = upsertTitle(db, { source: 'tvmaze', sourceId: id, mediaType: 'tv', title });
    const season = upsertSeason(db, t.id, { seasonNumber: 1, name: 'T1' });
    replaceEpisodes(db, season.id, [{ episodeNumber: 1, name: 'Ep 1', airDate }]);
    return t;
  };

  test('o aviso de episódio novo vale para as séries de todo mundo, um aviso por episódio', async () => {
    const ana = createProfile(db, { name: 'Ana' });
    const sharedShow = seriesAiring('900', 'Da casa', '2026-10-22');
    const anaShow = seriesAiring('901', 'Só da Ana', '2026-10-22');
    upsertLibraryEntry(db, sharedShow.id, { watchStatus: 'watching' });
    withProfile(ana.id, () => {
      upsertLibraryEntry(db, sharedShow.id, { watchStatus: 'watching' });
      upsertLibraryEntry(db, anaShow.id, { watchStatus: 'watching' });
    });
    const sent: string[] = [];
    const sink: NotifySink = { name: 'webhook', send: async (m: unknown) => void sent.push(JSON.stringify(m)) };
    const result = await runNotifyTick({ db, sinks: [sink], leadDays: 0, now: () => new Date(2026, 9, 22, 10, 0), attempts: new Map(), log: () => undefined });
    expect(result.notified).toBe(2);
    expect(sent.some((m) => m.includes('Só da Ana'))).toBe(true);
  });

  test('a agenda assinada é a do perfil do link; sem ele, ou com perfil desconhecido, a do principal', async () => {
    const ana = createProfile(db, { name: 'Ana' });
    const soon = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    const show = seriesAiring('902', 'Série da Ana', soon);
    withProfile(ana.id, () => upsertLibraryEntry(db, show.id, { watchStatus: 'watching' }));
    const ics = async (q: string) => (await calendarIcsRoutes.request(`/calendar.ics${q}`)).text();
    expect(await ics(`?profile=${ana.id}`)).toContain('Série da Ana');
    expect(await ics('')).not.toContain('Série da Ana');
    expect(await ics('?profile=nao-existe')).not.toContain('Série da Ana');
  });

  test('Trakt é do perfil principal: outro perfil recebe 403 sem tocar na conta', async () => {
    const ana = createProfile(db, { name: 'Ana' });
    const app = new Hono();
    app.use('/api/*', profileScope);
    app.route('/api/trakt', traktRoutes);
    const res = await app.request('/api/trakt/import', { method: 'POST', headers: { 'X-NW-Profile': ana.id } });
    expect(res.status).toBe(403);
  });
});

describe('backup em casa que já tem perfis', () => {
  test('recusa inteiro se a soma passar de 5 perfis', () => {
    const other = openDb(':memory:');
    for (const name of ['A', 'B', 'C', 'D']) createProfile(other, { name });
    const dump = validateBackup(JSON.parse(JSON.stringify(exportBackup(other))));
    createProfile(db, { name: 'Daqui' });
    expect(() => importBackup(db, dump)).toThrow(/limite/);
    expect(listProfileRows(db)).toHaveLength(2);
  });

  test('entrada de perfil que o backup não lista vai para o principal sem derrubar o import', () => {
    const ana = createProfile(db, { name: 'Ana' });
    const t = movie('40');
    upsertLibraryEntry(db, t.id, { watchStatus: 'watched' });
    withProfile(ana.id, () => upsertLibraryEntry(db, t.id, { watchStatus: 'want' }));
    const dump = JSON.parse(JSON.stringify(exportBackup(db)));
    delete dump.profiles;
    const fresh = openDb(':memory:');
    importBackup(fresh, validateBackup(dump));
    expect(fresh.query<{ n: number }, []>('SELECT COUNT(*) n FROM library_entries').get()?.n).toBe(1);
  });
});
