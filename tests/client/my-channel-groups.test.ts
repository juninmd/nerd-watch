import { describe, expect, test } from 'bun:test';
import type { MyTelegramChannelDto } from '../../src/client/api/telegram.ts';
import { groupMyChannels } from '../../src/client/channels/my-channel-groups.ts';

const ch = (handle: string, kind: MyTelegramChannelDto['kind']): MyTelegramChannelDto => ({ title: handle, handle, members: null, kind, added: false });

describe('groupMyChannels', () => {
  test('separa canais, grupos e fóruns nessa ordem, preservando a ordem interna', () => {
    const out = groupMyChannels([ch('f1', 'forum'), ch('g1', 'group'), ch('c1', 'channel'), ch('c2', 'channel')]);
    expect(out.map((s) => s.label)).toEqual(['Canais', 'Grupos', 'Fóruns']);
    expect(out[0]?.items.map((i) => i.handle)).toEqual(['c1', 'c2']);
  });

  test('omite seções vazias e aceita lista vazia', () => {
    expect(groupMyChannels([ch('g1', 'group')]).map((s) => s.kind)).toEqual(['group']);
    expect(groupMyChannels([])).toEqual([]);
  });
});
