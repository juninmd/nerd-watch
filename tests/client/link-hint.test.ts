import { describe, expect, test } from 'bun:test';
import { linkHintOf } from '../../src/client/channels/link-hint.ts';

describe('linkHintOf', () => {
  test('lê série, ano, temporada e episódio do nome do arquivo', () => {
    expect(linkHintOf({ fileName: 'Serie.Exemplo.2019.S02E03.1080p.WEB-DL.mkv' })).toMatchObject({ title: 'Serie Exemplo', year: 2019, season: 2, episode: 3, seasonAssumed: false });
  });

  test('sem temporada no nome assume 1 e avisa', () => {
    expect(linkHintOf({ fileName: 'Anime Exemplo - 05.mkv' })).toMatchObject({ season: 1, episode: 5, seasonAssumed: true });
  });

  test('cai para a legenda quando o arquivo não diz o episódio', () => {
    expect(linkHintOf({ fileName: 'video.mp4', caption: 'Serie Exemplo S01E02' })).toMatchObject({ title: 'Serie Exemplo', season: 1, episode: 2 });
  });

  test('filme ou nome sem episódio não gera dica', () => {
    expect(linkHintOf({ fileName: 'Filme.Exemplo.2020.1080p.mkv' })).toBeNull();
    expect(linkHintOf({})).toBeNull();
  });
});
