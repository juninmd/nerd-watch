import { describe, expect, test } from 'bun:test';
import { canRefreshMode, MODE_INFO, originLabel } from '../../src/client/connections/source-modes.ts';
import { parseEpisodeKey } from '../../src/client/channels/episode-key.ts';
import { itemDescription, itemFileName, itemTitle, needsTitleLink, orderItems, pickNextChannel, toDockItem, watchPath } from '../../src/client/channels/telegram-items.ts';

describe('itemTitle / itemDescription', () => {
  test('a primeira linha não vazia é o título e o resto vira descrição, mantendo as quebras', () => {
    const item = { messageId: '7', caption: '\nEpisódio 3 — final\n\nlinha dois\nlinha três' };
    expect(itemTitle(item)).toBe('Episódio 3 — final');
    expect(itemDescription(item)).toBe('linha dois\nlinha três');
  });

  test('sem legenda usa o id da mensagem; legenda de uma linha não tem descrição', () => {
    expect(itemTitle({ messageId: '9', caption: null })).toBe('Vídeo: mensagem 9');
    expect(itemTitle({ messageId: '9', caption: null, postedAt: '2026-11-12T15:00:00Z' })).toBe('Vídeo de 12/11/2026 · mensagem 9');
    expect(itemTitle({ messageId: '9', caption: null, postedAt: 'lixo' })).toBe('Vídeo: mensagem 9');
    expect(itemDescription({ caption: 'só o título' })).toBeNull();
    expect(itemDescription({ caption: null })).toBeNull();
  });

  test('texto longo não é cortado: a UI mostra a legenda inteira', () => {
    const caption = 'x'.repeat(200);
    expect(itemTitle({ messageId: '1', caption })).toBe(caption);
    expect(itemTitle({ messageId: '2', caption: `título\n${caption}` })).toBe('título');
  });

  test('nome do arquivo vem do Telegram e é aparado; vazio ou ausente vira null', () => {
    expect(itemFileName({ fileName: '  filme.2026.1080p.mkv  ' })).toBe('filme.2026.1080p.mkv');
    expect(itemFileName({ fileName: '   ' })).toBeNull();
    expect(itemFileName({})).toBeNull();
  });
});

describe('toDockItem / watchPath', () => {
  test('monta o item do player com chave estável por canal e mensagem', () => {
    const item = toDockItem({ titleId: 'c1', title: 'Canal' }, { messageId: '5', caption: 'Oi', durationSeconds: 30, thumbnailUrl: '/t', postedAt: null });
    expect(item).toMatchObject({ key: 'c1:5', title: 'Oi', subtitle: 'Canal', channelId: 'c1', messageId: '5', poster: '/t', durationSeconds: 30 });
    expect(item.src).toContain('/api/telegram/channels/c1/items/5/play');
    expect(item.route).toBe('/watch/c1/5');
    expect(watchPath('c1', '5')).toBe('/watch/c1/5');
  });
});

describe('modos de canal', () => {
  test('o link externo e o selo dizem de onde o canal vem', () => {
    expect(MODE_INFO.drive.open).toBe('Abrir no Drive');
    expect(MODE_INFO.public.open).toBe('Abrir no Telegram');
    expect(MODE_INFO.bot.badge).toBe('telegram · bot');
  });

  test('só o bot não tem como reler a origem; Telegram mostra @usuário e as demais fontes o nome', () => {
    expect(canRefreshMode('bot')).toBe(false);
    expect(canRefreshMode('webdav')).toBe(true);
    expect(originLabel('public', 'canal')).toBe('@canal');
    expect(originLabel('drive', '1AbC')).toBe('google drive');
  });
});

describe('pickNextChannel', () => {
  const ch = (titleId: string, itemCount: number) => ({ titleId, itemCount });

  test('sugere o seguinte da lista e volta ao início depois do último', () => {
    const list = [ch('a', 3), ch('b', 2), ch('c', 1)];
    expect(pickNextChannel(list, 'a')?.titleId).toBe('b');
    expect(pickNextChannel(list, 'c')?.titleId).toBe('a');
  });

  test('pula canais sem vídeo', () => {
    expect(pickNextChannel([ch('a', 3), ch('vazio', 0), ch('c', 1)], 'a')?.titleId).toBe('c');
  });

  test('sem outro canal com vídeos não sugere nada', () => {
    expect(pickNextChannel([ch('a', 3)], 'a')).toBeNull();
    expect(pickNextChannel([ch('a', 3), ch('b', 0)], 'a')).toBeNull();
    expect(pickNextChannel([], 'a')).toBeNull();
  });

  test('canal atual fora da lista começa do primeiro com vídeos', () => {
    expect(pickNextChannel([ch('vazio', 0), ch('a', 1), ch('b', 1)], 'x')?.titleId).toBe('a');
  });
});

describe('orderItems', () => {
  const items = [{ messageId: '20' }, { messageId: '3' }, { messageId: '100' }];

  test('mais recente primeiro compara os ids como números, não como texto', () => {
    expect(orderItems(items, 'newest').map((i) => i.messageId)).toEqual(['100', '20', '3']);
  });

  test('mais antigo primeiro é o inverso', () => {
    expect(orderItems(items, 'oldest').map((i) => i.messageId)).toEqual(['3', '20', '100']);
  });

  test('não muda a lista original', () => {
    orderItems(items, 'oldest');
    expect(items.map((i) => i.messageId)).toEqual(['20', '3', '100']);
  });

  test('modo episodes ordena por temporada e episódio mesmo com messageId fora de ordem', () => {
    const outOfOrder = [
      { messageId: '101', caption: 'S01E10 - Final' },
      { messageId: '105', caption: 'S01E02 - Segundo' },
      { messageId: '102', caption: 'S02E01 - Nova temporada' },
      { messageId: '103', caption: 'S01E01 - Piloto' },
      { messageId: '104', caption: 'Aviso do canal' },
    ];
    expect(orderItems(outOfOrder, 'episodes').map((i) => i.messageId)).toEqual(['103', '105', '101', '102', '104']);
  });

  test('modo episodes reconhece Ep/Episódio/1x02/#03/numeração inicial e desempata por ordem natural', () => {
    const mixed = [
      { messageId: '10', caption: 'Episódio 10 [1080p]' },
      { messageId: '11', caption: 'Ep. 2 - Continuação' },
      { messageId: '12', caption: '01 - Abertura' },
      { messageId: '13', caption: 'Temporada 2\nEp 1' },
    ];
    expect(orderItems(mixed, 'episodes').map((i) => i.messageId)).toEqual(['12', '11', '10', '13']);
  });

  test('parseEpisodeKey ignora resoluções e anos no início do título', () => {
    expect(parseEpisodeKey('Trailer 1080p 720x480')).toBeNull();
    expect(parseEpisodeKey('2026 - Resumo do ano')).toBeNull();
    expect(parseEpisodeKey('1x05 - Episódio')).toEqual({ season: 1, episode: 5, part: 0 });
  });
});

describe('orderItems por data e nome', () => {
  const v = [
    { messageId: '5', caption: 'Beta', postedAt: '2024-01-01T00:00:00Z' },
    { messageId: '9', caption: 'álfa 10', postedAt: '2023-01-01T00:00:00Z' },
    { messageId: '1', caption: 'álfa 2', postedAt: '2025-01-01T00:00:00Z' },
  ];
  test('data usa postedAt antes do id', () => {
    expect(orderItems(v, 'newest').map((i) => i.messageId)).toEqual(['1', '5', '9']);
  });
  test('nome ignora acento e ordena números naturalmente', () => {
    expect(orderItems(v, 'name').map((i) => i.caption)).toEqual(['álfa 2', 'álfa 10', 'Beta']);
    expect(orderItems(v, 'name-desc').map((i) => i.caption)).toEqual(['Beta', 'álfa 10', 'álfa 2']);
  });
  test('sem legenda o título vem do nome do arquivo', () => {
    expect(itemTitle({ messageId: '3', caption: null, fileName: 'Ep 01.mp4' })).toBe('Ep 01');
  });
});

describe('needsTitleLink', () => {
  test('vídeo com legenda ou nome de arquivo já tem título: não oferece vincular', () => {
    expect(needsTitleLink({ caption: 'Naruto ep 1' })).toBe(false);
    expect(needsTitleLink({ fileName: 'ep1.mkv' })).toBe(false);
  });
  test('sem legenda nem arquivo oferece vincular; vínculo existente continua editável', () => {
    expect(needsTitleLink({ caption: '  ', fileName: null })).toBe(true);
    expect(needsTitleLink({ caption: 'x', link: { status: 'linked' } })).toBe(true);
  });
});
