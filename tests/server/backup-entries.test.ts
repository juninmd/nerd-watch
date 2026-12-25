import { beforeEach, describe, expect, test } from 'bun:test';
import { getDb, openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { backupRoutes } from '../../src/server/routes/backup.ts';

beforeEach(() => {
  resetDbForTests(openDb(':memory:'));
});

const NOW = '2026-01-02T03:04:05.000Z';
const title = { id: 't', source: 'tmdb', source_id: '1', media_type: 'movie', title: 'Filme', created_at: NOW };
const entry = { id: 'e', title_id: 't', watch_status: 'watched', rating: 8, added_at: NOW, updated_at: NOW };
const post = (entries: unknown[]) =>
  backupRoutes.request('/import', { method: 'POST', body: JSON.stringify({ version: 1, titles: [title], seasons: [], episodes: [], libraryEntries: entries }) });

describe('backup com entrada de biblioteca inválida', () => {
  test('diz a linha e o campo, e não grava nada', async () => {
    const bad: Array<[Record<string, unknown>, string]> = [
      [{ rating: 99 }, 'rating'],
      [{ rating: '5' }, 'rating'],
      [{ watch_status: 'hacked' }, 'watch_status'],
      [{ title_id: null }, 'title_id'],
      [{ current_episode: 1.5 }, 'current_episode'],
    ];
    for (const [patch, field] of bad) {
      const res = await post([entry, { ...entry, id: 'x', ...patch }]);
      expect(res.status).toBe(400);
      expect((await res.json()).error).toBe(`libraryEntries[1].${field}: valor inválido`);
    }
    expect((await getDb()).query<{ n: number }, []>('SELECT COUNT(*) AS n FROM titles').get()?.n).toBe(0);
  });

  test('muitos erros não viram uma mensagem sem fim', async () => {
    const res = await post(Array.from({ length: 25 }, (_, i) => ({ ...entry, id: `e${i}`, rating: 99 })));
    const { error } = await res.json();
    expect(error.split('; ')).toHaveLength(21);
    expect(error).toEndWith('e mais 5');
  });

  test('entrada boa, sem os campos opcionais, continua importando', async () => {
    const { rating: _rating, ...minimal } = entry;
    expect((await post([minimal])).status).toBe(200);
  });
});
