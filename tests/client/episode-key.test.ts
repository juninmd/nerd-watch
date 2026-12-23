import { describe, expect, test } from 'bun:test';
import { compareEpisodeKeys, episodeKeyOf, parseEpisodeKey } from '../../src/client/channels/episode-key.ts';
import { orderItems } from '../../src/client/channels/telegram-items.ts';

const key = (season: number, episode: number, part = 0) => ({ season, episode, part });

describe('parseEpisodeKey', () => {
  test('formatos de temporada e episódio do PR #386', () => {
    expect(parseEpisodeKey('S01E02 - Segundo')).toEqual(key(1, 2));
    expect(parseEpisodeKey('s2.e10')).toEqual(key(2, 10));
    expect(parseEpisodeKey('1x05 - Episódio')).toEqual(key(1, 5));
    expect(parseEpisodeKey('Episódio 10 [1080p]')).toEqual(key(1, 10));
    expect(parseEpisodeKey('Ep. 2 - Continuação')).toEqual(key(1, 2));
    expect(parseEpisodeKey('Anime #03')).toEqual(key(1, 3));
    expect(parseEpisodeKey('Temporada 2\nEp 1')).toEqual(key(2, 1));
    expect(parseEpisodeKey('01 - Abertura')).toEqual(key(1, 1));
  });

  test('temporada por extenso, ordinal e só na descrição', () => {
    expect(parseEpisodeKey('2ª temporada - episódio 4')).toEqual(key(2, 4));
    expect(parseEpisodeKey('Season 3 Episode 7')).toEqual(key(3, 7));
    expect(parseEpisodeKey('Capítulo 7\nTemporada 3')).toEqual(key(3, 7));
    expect(parseEpisodeKey('[05] Final')).toEqual(key(1, 5));
  });

  test('a descrição não troca o episódio do título', () => {
    expect(parseEpisodeKey('Episódio 2\nNo ep 5 a gente volta ao assunto')).toEqual(key(1, 2));
  });

  test('parte desempata o mesmo episódio; sem episódio a parte vira o número', () => {
    expect(parseEpisodeKey('Ep 3 - Parte 2')).toEqual(key(1, 3, 2));
    expect(parseEpisodeKey('Parte 2 - Ep 3')).toEqual(key(1, 3, 2));
    expect(parseEpisodeKey('Duna Parte 2')).toEqual(key(1, 2));
  });

  test('falsos positivos: resolução, ano e hora não viram episódio', () => {
    expect(parseEpisodeKey('Trailer 1080p 720x480')).toBeNull();
    expect(parseEpisodeKey('Show em 1920x1080')).toBeNull();
    expect(parseEpisodeKey('2026 - Resumo do ano')).toBeNull();
    expect(parseEpisodeKey('Retrospectiva [2026]')).toBeNull();
    expect(parseEpisodeKey('Melhores momentos #2025')).toBeNull();
    expect(parseEpisodeKey('Live 10:30 - notícias')).toBeNull();
    expect(parseEpisodeKey('Aviso do canal [1080p]')).toBeNull();
    expect(parseEpisodeKey('')).toBeNull();
    expect(parseEpisodeKey(null)).toBeNull();
  });

  test('sem legenda, o nome do arquivo também serve', () => {
    expect(episodeKeyOf({ caption: null, fileName: 'Serie.S02E03.1080p.mkv' })).toEqual(key(2, 3));
    expect(episodeKeyOf({ caption: 'Ep 4', fileName: 'S09E09.mkv' })).toEqual(key(1, 4));
    expect(episodeKeyOf({ caption: null, fileName: null })).toBeNull();
  });

  test('compareEpisodeKeys: temporada, episódio, parte; sem número vai pro fim', () => {
    expect(compareEpisodeKeys(key(1, 2), key(1, 10))).toBeLessThan(0);
    expect(compareEpisodeKeys(key(2, 1), key(1, 10))).toBeGreaterThan(0);
    expect(compareEpisodeKeys(key(1, 3, 1), key(1, 3, 2))).toBeLessThan(0);
    expect(compareEpisodeKeys(key(1, 1), null)).toBeLessThan(0);
    expect(compareEpisodeKeys(null, key(1, 1))).toBeGreaterThan(0);
    expect(compareEpisodeKeys(null, null)).toBe(0);
  });
});

describe("orderItems 'episodes'", () => {
  test('ordena por temporada e episódio mesmo com messageId fora de ordem (caso do PR #386)', () => {
    const outOfOrder = [
      { messageId: '101', caption: 'S01E10 - Final' },
      { messageId: '105', caption: 'S01E02 - Segundo' },
      { messageId: '102', caption: 'S02E01 - Nova temporada' },
      { messageId: '103', caption: 'S01E01 - Piloto' },
      { messageId: '104', caption: 'Aviso do canal' },
    ];
    expect(orderItems(outOfOrder, 'episodes').map((i) => i.messageId)).toEqual(['103', '105', '101', '102', '104']);
  });

  test('formatos misturados (caso do PR #386)', () => {
    const mixed = [
      { messageId: '10', caption: 'Episódio 10 [1080p]' },
      { messageId: '11', caption: 'Ep. 2 - Continuação' },
      { messageId: '12', caption: '01 - Abertura' },
      { messageId: '13', caption: 'Temporada 2\nEp 1' },
    ];
    expect(orderItems(mixed, 'episodes').map((i) => i.messageId)).toEqual(['12', '11', '10', '13']);
  });

  test('sem número: nome natural, depois do mais antigo ao mais novo; não altera a lista original', () => {
    const items = [
      { messageId: '9', caption: 'Bônus 10', postedAt: '2026-01-03T00:00:00Z' },
      { messageId: '8', caption: 'Bônus 2', postedAt: '2026-01-02T00:00:00Z' },
      { messageId: '7', caption: 'Ep 1', postedAt: '2026-01-01T00:00:00Z' },
      { messageId: '6', caption: 'Bônus 2', postedAt: '2026-01-05T00:00:00Z' },
    ];
    expect(orderItems(items, 'episodes').map((i) => i.messageId)).toEqual(['7', '8', '6', '9']);
    expect(items.map((i) => i.messageId)).toEqual(['9', '8', '7', '6']);
  });
});
