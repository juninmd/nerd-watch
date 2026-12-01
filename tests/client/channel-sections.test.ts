import { describe, expect, test } from 'bun:test';
import { pinnedPosts, pinnedVideos, topicPlaylists } from '../../src/client/channels/channel-sections.ts';
import { buildTopicTabs } from '../../src/client/channels/channel-topics.ts';

const item = (messageId: string, topicId: string | null, postedAt: string, thumbnailUrl: string | null = null) => ({ messageId, topicId, postedAt, thumbnailUrl });
const items = [item('1', null, '2026-01-01'), item('2', '10', '2026-02-01', 't2'), item('3', '10', '2026-03-01', 't3')];
const pins = [{ messageId: '3', text: 'regras', postedAt: null }, { messageId: '99', text: 'só texto', postedAt: null }];

describe('fixados', () => {
  test('vídeo fixado vem na ordem das fixadas e pins sem vídeo importado ficam de fora', () => {
    expect(pinnedVideos(items, pins).map((i) => i.messageId)).toEqual(['3']);
  });
  test('posts fixos mantêm o post sem vídeo (texto continua visível)', () => {
    expect(pinnedPosts(items, pins).map((p) => [p.pin.messageId, p.item?.messageId ?? null])).toEqual([['3', '3'], ['99', null]]);
  });
});

describe('topicPlaylists', () => {
  test('cada tópico tem capa e data do vídeo mais recente; tópico vazio não quebra', () => {
    const tabs = buildTopicTabs(items, [{ topicId: '10', title: 'Anime', pinned: false }, { topicId: '20', title: 'Vazio', pinned: false }]);
    const lists = topicPlaylists(items, tabs);
    const anime = lists.find((l) => l.tab.id === '10');
    expect([anime?.cover, anime?.latestAt]).toEqual(['t2', '2026-03-01']);
    expect(lists.find((l) => l.tab.id === '20')).toMatchObject({ cover: null, latestAt: null });
  });
});
