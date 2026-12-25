import { beforeEach, describe, expect, test } from 'bun:test';
import { getDb, openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { backupRoutes } from '../../src/server/routes/backup.ts';

beforeEach(() => {
  resetDbForTests(openDb(':memory:'));
});

const NOW = '2026-01-02T03:04:05.000Z';
const title = { id: 't', source: 'tmdb', source_id: '1', media_type: 'tv', title: 'Série', created_at: NOW, vote_average: 7.5, release_date: '2020-01-01' };
const season = { id: 's', title_id: 't', season_number: 1, name: 'Temporada 1' };
const episode = { id: 'ep', season_id: 's', episode_number: 1, name: 'Piloto', runtime: 42 };
const channel = { id: 't', mode: 'public', handle: 'canal', created_at: NOW };
const item = { id: 'i', channel_id: 't', message_id: '10', caption: 'oi', duration_seconds: 60, width: 1280, height: 720, supports_streaming: 1 };

const backup = (patch: Record<string, unknown[]> = {}) => ({
  version: 1,
  titles: [title],
  seasons: [season],
  episodes: [episode],
  libraryEntries: [],
  telegramChannels: [channel],
  telegramItems: [item],
  ...patch,
});
const post = (body: unknown) => backupRoutes.request('/import', { method: 'POST', body: JSON.stringify(body) });
const count = async (table: string) => (await getDb()).query<{ n: number }, []>(`SELECT COUNT(*) AS n FROM ${table}`).get()?.n;

describe('backup: cada linha das outras tabelas também é conferida', () => {
  test('um backup bom importa títulos, temporadas, episódios e o canal', async () => {
    const res = await post(backup());
    expect(res.status).toBe(200);
    expect(await count('titles')).toBe(1);
    expect(await count('episodes')).toBe(1);
    expect(await count('telegram_items')).toBe(1);
  });

  test('campo errado vira 400 com tabela, linha e campo, sem ecoar o valor e sem gravar nada', async () => {
    const cases: Array<[Record<string, unknown[]>, string]> = [
      [{ titles: [{ ...title, media_type: 'novela' }] }, 'titles[0].media_type'],
      [{ titles: [{ ...title, vote_average: 'dez' }] }, 'titles[0].vote_average'],
      [{ titles: [{ ...title, vote_average: 42 }] }, 'titles[0].vote_average'],
      [{ titles: [{ ...title, overview: 'x'.repeat(20_001) }] }, 'titles[0].overview'],
      [{ titles: [{ ...title, created_at: 'ontem' }] }, 'titles[0].created_at'],
      [{ seasons: [{ ...season, season_number: -1 }] }, 'seasons[0].season_number'],
      [{ episodes: [{ ...episode, runtime: '42min' }] }, 'episodes[0].runtime'],
      [{ telegramChannels: [{ ...channel, mode: 'ftp' }] }, 'telegramChannels[0].mode'],
      [{ telegramItems: [{ ...item, file_ref: { path: '/etc/passwd' } }] }, 'telegramItems[0].file_ref'],
      [{ telegramItems: [{ ...item, supports_streaming: 7 }] }, 'telegramItems[0].supports_streaming'],
    ];
    for (const [patch, field] of cases) {
      const res = await post(backup(patch));
      expect(res.status).toBe(400);
      const { error } = (await res.json()) as { error: string };
      expect(error).toBe(`${field}: valor inválido`);
      expect(error).not.toContain('passwd');
    }
    expect(await count('titles')).toBe(0);
  });

  test('backup antigo, sem as colunas opcionais e sem tabelas do Telegram, continua importando', async () => {
    const minimal = { id: 't', source: 'tmdb', source_id: '1', media_type: 'movie', title: 'Filme', created_at: NOW };
    const res = await post({ version: 1, titles: [minimal], seasons: [], episodes: [], libraryEntries: [] });
    expect(res.status).toBe(200);
  });

  test('o que o próprio app exporta volta sem erro', async () => {
    expect((await post(backup())).status).toBe(200);
    const exported = await (await backupRoutes.request('/')).json();
    resetDbForTests(openDb(':memory:'));
    expect((await post(exported)).status).toBe(200);
    expect(await count('telegram_items')).toBe(1);
  });
});
