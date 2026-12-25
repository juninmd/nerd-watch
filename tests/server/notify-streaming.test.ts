import { beforeEach, describe, expect, test } from 'bun:test';
import type { Database } from 'bun:sqlite';
import { getDb, openDb, resetDbForTests } from '../../src/server/db/database.ts';
import type { NotifyMessage } from '../../src/server/notify/message.ts';
import type { NotifySink } from '../../src/server/notify/sinks.ts';
import { runStreamingTick } from '../../src/server/notify/streaming.ts';
import { upsertLibraryEntry } from '../../src/server/repo/library.ts';
import { upsertTitle } from '../../src/server/repo/titles.ts';

let db: Database;
beforeEach(async () => {
  resetDbForTests(openDb(':memory:'));
  db = await getDb();
});

const want = (id: string, status: 'want' | 'watched' = 'want') => {
  const t = upsertTitle(db, { source: 'tmdb', sourceId: id, mediaType: 'movie', title: `Filme ${id}`, overview: null, posterPath: null, backdropPath: null, releaseDate: null, voteAverage: null });
  upsertLibraryEntry(db, t.id, { watchStatus: status });
};

const rig = (fail = false) => {
  const sent: NotifyMessage[] = [];
  const sink: NotifySink = {
    name: 'ntfy',
    send: async (m) => {
      if (fail) throw new Error('x');
      sent.push(m);
    },
  };
  let services: string[] = [];
  const tick = () => runStreamingTick({ db, sinks: [sink], services: async () => services, now: () => new Date('2026-11-29T12:00:00Z'), log: () => undefined });
  return { sent, tick, set: (s: string[]) => (services = s) };
};

describe('chegou no streaming', () => {
  test('a primeira rodada só registra o que já estava lá; serviço novo depois avisa uma vez', async () => {
    want('1');
    const r = rig();
    r.set(['Netflix']);
    expect(await r.tick()).toBe(0);
    r.set(['Netflix', 'Max']);
    expect(await r.tick()).toBe(1);
    expect(r.sent[0]?.text).toBe('Filme 1 chegou em Max');
    expect(r.sent[0]?.kind).toBe('streaming');
    expect(await r.tick()).toBe(0);
  });

  test('só "quero ver" é vigiado', async () => {
    want('2', 'watched');
    const r = rig();
    r.set(['Netflix']);
    await r.tick();
    r.set(['Netflix', 'Max']);
    expect(await r.tick()).toBe(0);
  });

  test('destino fora do ar não marca como enviado: a próxima rodada tenta de novo', async () => {
    want('3');
    const ok = rig();
    ok.set([]);
    await ok.tick();
    const bad = rig(true);
    bad.set(['Max']);
    expect(await bad.tick()).toBe(0);
    ok.set(['Max']);
    expect(await ok.tick()).toBe(1);
  });
});
