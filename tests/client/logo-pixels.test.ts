import { describe, expect, test } from 'bun:test';
import { logoRef } from '../../src/client/catalog/use-title-logo.ts';
import { logoShape } from '../../src/client/ui/logo-pixels.ts';

type Rgba = [number, number, number, number];
const CLEAR: Rgba = [0, 0, 0, 0];
const BLACK: Rgba = [0, 0, 0, 255];
const WHITE: Rgba = [255, 255, 255, 255];
const RED: Rgba = [230, 20, 30, 255];
const shape = (rows: Rgba[][]) => logoShape(rows.flat(2), rows[0]?.length ?? 0, rows.length);

describe('logoShape', () => {
  test('logo preto e logo branco são reconhecidos: são os que somem no fundo do tema', () => {
    expect(shape([[BLACK, BLACK]])?.tone).toBe('dark');
    expect(shape([[WHITE, WHITE]])?.tone).toBe('light');
  });

  test('logo com cor própria não é repintado', () => {
    expect(shape([[RED, WHITE]])?.tone).toBe('color');
    expect(shape([[BLACK, WHITE]])?.tone).toBe('color');
  });

  test('sombra translúcida não escurece um logo branco', () => {
    expect(shape([[WHITE, [0, 0, 0, 120], [0, 0, 0, 120]]])?.tone).toBe('light');
  });

  test('a caixa descarta a sobra transparente, que empurrava o logo para longe da margem do texto', () => {
    expect(
      shape([
        [CLEAR, CLEAR, CLEAR, CLEAR],
        [CLEAR, WHITE, WHITE, CLEAR],
      ])?.box,
    ).toEqual({ left: 0.25, top: 0.5, right: 0.75, bottom: 1 });
  });

  test('imagem vazia não vira logo: o nome continua grande', () => {
    expect(shape([[CLEAR, CLEAR]])).toBeNull();
  });
});

describe('logoRef', () => {
  test('só pede logo para fonte que chega ao IMDb', () => {
    expect(logoRef('tvmaze', '82', 'tv')).toEqual({ source: 'tvmaze', id: '82', mediaType: 'tv' });
    expect(logoRef('tmdb', 'demo-mare-alta', 'tv')).toBeNull();
    expect(logoRef('archive', '10', 'movie')).toBeNull();
  });
});
