import { describe, expect, test } from 'bun:test';
import { isLoadingAll, videoCountLabel, waitLabel } from '../../src/client/channels/video-count.ts';

const base = { total: 340, matches: 12, visible: 60, filtered: false, incomplete: true } as const;

describe('videoCountLabel', () => {
  test('carregando: mostra o progresso, com filtro diz que ainda está chegando', () => {
    expect(videoCountLabel({ ...base, status: { kind: 'loading' } })).toBe('Carregando… 340 vídeos');
    expect(videoCountLabel({ ...base, filtered: true, status: { kind: 'loading' } })).toBe('12 de 340 vídeos até agora · carregando o canal…');
  });

  test('esperando o Telegram: diz quanto falta', () => {
    expect(videoCountLabel({ ...base, status: { kind: 'waiting', seconds: 12 } })).toBe('O Telegram pediu uma pausa: continua em 12 s · 340 vídeos até agora');
  });

  test('canal inteiro carregado: só a conta, sem "carregados"', () => {
    expect(videoCountLabel({ ...base, total: 1200, filtered: true, incomplete: false, status: { kind: 'idle' } })).toBe('12 de 1200 vídeos');
    expect(videoCountLabel({ ...base, total: 1200, incomplete: false, status: { kind: 'idle' } })).toBe('mostrando 60 de 1200');
    expect(videoCountLabel({ ...base, total: 40, incomplete: false, status: { kind: 'idle' } })).toBe('');
  });

  test('parado no meio (pausa, erro): o filtro avisa que só vale para os carregados', () => {
    expect(videoCountLabel({ ...base, filtered: true, status: { kind: 'paused' } })).toBe('12 de 340 vídeos carregados');
    expect(videoCountLabel({ ...base, total: 1, matches: 1, filtered: true, status: { kind: 'error', message: 'x' } })).toBe('1 de 1 vídeo carregado');
  });

  test('isLoadingAll e waitLabel', () => {
    expect(isLoadingAll({ kind: 'waiting', seconds: 3 })).toBe(true);
    expect(isLoadingAll({ kind: 'rate-limited', seconds: 3 })).toBe(false);
    expect(waitLabel(12)).toBe('12 s');
    expect(waitLabel(600)).toBe('10 min');
    expect(waitLabel(7200)).toBe('2 h');
  });
});
