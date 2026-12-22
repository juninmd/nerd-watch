import { describe, expect, test } from 'bun:test';
import { matchMark } from '../../src/client/tv/tv-focus-memory.ts';
import { isFarAway, pickTarget } from '../../src/client/tv/tv-geometry.ts';
import { seekStep, type TvKeyInput, tvKeyOf } from '../../src/client/tv/tv-keys.ts';
import { isTvAgent, parseTvPref, resolveTv, tvPrefFromSearch } from '../../src/client/tv/tv-mode.ts';
import type { Box } from '../../src/client/ui/spatial-nav.ts';

const SAMSUNG_2025 =
  'Mozilla/5.0 (SMART-TV; LINUX; Tizen 9.0) AppleWebKit/537.36 (KHTML, like Gecko) 120.0.6099.5/9.0 TV Safari/537.36';
const press = (over: Partial<TvKeyInput>): TvKeyInput => ({
  key: 'Unidentified',
  keyCode: 0,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...over,
});
const box = (left: number, top: number, width: number, height: number): Box => ({ left, top, right: left + width, bottom: top + height });

describe('quando o modo TV liga', () => {
  test('sozinho numa Samsung de 2025, e nunca no computador nem no celular', () => {
    expect(resolveTv('auto', SAMSUNG_2025)).toBe(true);
    expect(isTvAgent('Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 Chrome/108.0.0.0 Safari/537.36')).toBe(true);
    expect(isTvAgent('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36')).toBe(false);
    expect(isTvAgent('Mozilla/5.0 (Linux; Android 15; SM-S931B) AppleWebKit/537.36 SamsungBrowser/27.0 Mobile Safari/537.36')).toBe(false);
  });

  test('a escolha da pessoa vence a detecção, e valor estranho volta ao automático', () => {
    expect(resolveTv('off', SAMSUNG_2025)).toBe(false);
    expect(resolveTv('on', 'Mozilla/5.0 (Windows NT 10.0)')).toBe(true);
    expect(parseTvPref('talvez')).toBe('auto');
  });

  test('o endereço força com ?tv=1 e ?tv=0; o resto não muda nada', () => {
    expect(tvPrefFromSearch('?tv=1')).toBe('on');
    expect(tvPrefFromSearch('?tv=0')).toBe('off');
    expect(tvPrefFromSearch('?tv=sim')).toBeNull();
    expect(tvPrefFromSearch('')).toBeNull();
  });
});

describe('teclas do controle', () => {
  test('a Samsung manda Voltar e as teclas de mídia só pelo número', () => {
    expect(tvKeyOf(press({ keyCode: 10009 }))).toBe('back');
    expect(tvKeyOf(press({ keyCode: 10252 }))).toBe('playPause');
    expect(tvKeyOf(press({ keyCode: 412 }))).toBe('rewind');
    expect(tvKeyOf(press({ keyCode: 417 }))).toBe('forward');
  });

  test('letra e atalho com modificador continuam sendo do teclado', () => {
    expect(tvKeyOf(press({ key: 'k', keyCode: 75 }))).toBeNull();
    expect(tvKeyOf(press({ key: 'ArrowLeft', keyCode: 37, altKey: true }))).toBeNull();
  });

  test('segurar a seta acelera a busca no vídeo', () => {
    expect(seekStep(0)).toBe(10);
    expect(seekStep(20)).toBe(30);
  });
});

describe('para onde a seta vai', () => {
  test('→ no fim da fileira para, em vez de cair na fileira de baixo', () => {
    expect(pickTarget(box(900, 0, 100, 40), [box(0, 100, 100, 40), box(1100, 300, 100, 40)], 'right')).toBeNull();
  });

  test('↓ vai à fileira vizinha mesmo desalinhada, não à que está mais longe e alinhada', () => {
    const action = box(1200, 0, 120, 40);
    expect(pickTarget(action, [box(0, 60, 200, 300), box(1200, 700, 200, 300)], 'down')).toBe(0);
  });

  test('botão dentro do campo é alcançado por → e devolve o foco por ←', () => {
    const field = box(0, 0, 400, 48);
    const eye = box(350, 4, 40, 40);
    expect(pickTarget(field, [eye], 'right')).toBe(0);
    expect(pickTarget(eye, [field], 'left')).toBe(0);
    expect(pickTarget(field, [eye], 'left')).toBeNull();
  });

  test('ação no canto do cartão fica em ↑, para → andar de cartão em cartão', () => {
    const card = box(0, 0, 300, 200);
    const others = [box(250, 5, 44, 44), box(320, 0, 300, 200)];
    expect(pickTarget(card, others, 'right')).toBe(1);
    expect(pickTarget(card, others, 'up')).toBe(0);
  });

  test('↑ no cartão pega a ação dele, não a do cartão ao lado', () => {
    const card = box(1422, 1118, 421, 445);
    expect(pickTarget(card, [box(1315, 1126, 72, 72), box(1763, 1126, 72, 72)], 'up')).toBe(1);
  });

  test('alvo muito abaixo da dobra pede rolagem antes, para o texto no meio ser lido', () => {
    const view = { top: 0, bottom: 1000 };
    expect(isFarAway(box(0, 1100, 10, 10), view, 'down')).toBe(false);
    expect(isFarAway(box(0, 1400, 10, 10), view, 'down')).toBe(true);
    expect(isFarAway(box(0, -600, 10, 10), view, 'up')).toBe(true);
  });
});

describe('foco ao voltar', () => {
  test('título repetido em dois trilhos: volta ao da posição mais próxima', () => {
    expect(matchMark(['A', 'B', 'C', 'B'], { label: 'B', index: 3 })).toBe(3);
    expect(matchMark(['A', 'B', 'C', 'B'], { label: 'B', index: 0 })).toBe(1);
  });

  test('título que saiu da lista não devolve um cartão qualquer', () => {
    expect(matchMark(['A', 'C'], { label: 'B', index: 1 })).toBeNull();
  });
});
