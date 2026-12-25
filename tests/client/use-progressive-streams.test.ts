import { describe, expect, test } from 'bun:test';
import { addAnswer, allAnswered, startCollect } from '../../src/client/player/source-collector.ts';

// A carga progressiva do título é montada sobre estas funções: a ordem dos addons é a da instalação, não a de chegada.
describe('carga progressiva dos addons', () => {
  const addons = [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }];
  const group = (addonId: string) => ({ addonId, name: addonId, host: 'h', type: 'movie', contentId: 'tt1', streams: [], error: null });

  test('addon lento que chega primeiro não passa na frente do segundo da lista', () => {
    let c = startCollect(addons);
    c = addAnswer(c, 'b', { imdbId: 'tt1', addons: [group('b')] });
    c = addAnswer(c, 'a', { imdbId: 'tt1', addons: [group('a')] });
    expect(c.dto.addons.map((g) => g.addonId)).toEqual(['a', 'b']);
    expect(allAnswered(c)).toBe(true);
  });

  test('addon que falha vira erro sem derrubar os outros', () => {
    let c = startCollect(addons);
    c = addAnswer(c, 'a', null);
    expect(c.addons[0]?.status).toBe('error');
    expect(allAnswered(c)).toBe(false);
  });
});
