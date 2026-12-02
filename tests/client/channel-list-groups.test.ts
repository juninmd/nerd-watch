import { describe, expect, test } from 'bun:test';
import type { TelegramChannelDto } from '../../src/client/api/telegram.ts';
import { groupChannelList } from '../../src/client/channels/channel-list-groups.ts';

const ch = (id: string, mode: TelegramChannelDto['mode'], kind: TelegramChannelDto['kind']): TelegramChannelDto => ({
  titleId: id,
  handle: id,
  mode,
  title: id,
  posterUrl: null,
  description: null,
  link: null,
  itemCount: 0,
  kind,
  canLoadMore: false,
});

describe('groupChannelList', () => {
  test('separa canais, grupos, fóruns e fontes de arquivo, mantendo a ordem', () => {
    const out = groupChannelList([ch('f', 'personal', 'forum'), ch('d', 'drive', null), ch('g', 'personal', 'group'), ch('c1', 'public', 'channel'), ch('c2', 'bot', 'channel')]);
    expect(out.map((s) => s.label)).toEqual(['Canais', 'Grupos', 'Fóruns', 'Pastas e outras fontes']);
    expect(out[0]?.items.map((i) => i.titleId)).toEqual(['c1', 'c2']);
  });

  test('canal do Telegram sem tipo descoberto cai em Canais; fonte de arquivo nunca', () => {
    const out = groupChannelList([ch('antigo', 'personal', null), ch('pasta', 'drive', 'forum')]);
    expect(out.map((s) => [s.key, s.items.length])).toEqual([['channel', 1], ['source', 1]]);
  });

  test('lista vazia não gera seção', () => {
    expect(groupChannelList([])).toEqual([]);
  });
});
