import { describe, expect, test } from 'bun:test';
import { isPrivateHandle, parseTelegramRef, privateChannelId } from '../../src/server/providers/telegram/ref.ts';

const privateRef = { handle: 'c/1234567890', private: true };

describe('parseTelegramRef — canal ou grupo privado', () => {
  test.each([
    ['https://t.me/c/1234567890/7', 'link de mensagem'],
    ['t.me/c/1234567890/7', 'sem esquema'],
    ['https://t.me/c/1234567890/5/7', 'mensagem dentro de um tópico de fórum'],
    ['https://t.me/c/1234567890', 'sem número de mensagem'],
    ['https://t.me/c/1234567890/7?single', 'com query'],
    ['https://telegram.me/c/1234567890/7', 'domínio alternativo'],
    ['tg://privatepost?channel=1234567890&post=7', 'link de app'],
    ['-1001234567890', 'id no formato da Bot API'],
    ['c/1234567890', 'forma canônica'],
    ['1234567890', 'só o número'],
    ['  https://t.me/c/1234567890/7  ', 'espaços nas pontas'],
  ])('%s (%s)', (input) => {
    expect(parseTelegramRef(input)).toEqual(privateRef);
  });

  test('recusa ids que não são de canal', () => {
    for (const bad of ['https://t.me/c/0/7', 'https://t.me/c/abc/7', 'https://t.me/c/', 'c/-5', '12345678901234567', 'https://t.me/c/00123/4']) {
      expect(parseTelegramRef(bad)).toBeNull();
    }
  });
});

describe('parseTelegramRef — canal público', () => {
  test.each([
    ['@cine_ch', 'cine_ch'],
    ['cine_ch', 'cine_ch'],
    ['https://t.me/cine_ch', 'cine_ch'],
    ['https://t.me/cine_ch/123', 'cine_ch'],
    ['https://t.me/s/cine_ch', 'cine_ch'],
    ['http://www.t.me/cine_ch', 'cine_ch'],
  ])('%s', (input, handle) => {
    expect(parseTelegramRef(input)).toEqual({ handle, private: false });
  });

  test('recusa convite, host estranho e lixo', () => {
    for (const bad of ['', '   ', 'a', 'https://t.me/+AbCdEf123', 'https://t.me/joinchat/AbCdEf', 'https://evil.example/c/1234567890/7', 'https://t.me.evil.example/cine_ch', 'cine ch', 'tg://resolve?domain=cine_ch']) {
      expect(parseTelegramRef(bad)).toBeNull();
    }
  });
});

describe('handle privado', () => {
  test('isPrivateHandle / privateChannelId só aceitam a forma canônica', () => {
    expect(isPrivateHandle('c/1234567890')).toBe(true);
    expect(privateChannelId('c/1234567890')).toBe('1234567890');
    for (const other of ['cine_ch', 'c/', 'c/abc', 'c/0', 'x/1234567890', '']) {
      expect(isPrivateHandle(other)).toBe(false);
      expect(privateChannelId(other)).toBeNull();
    }
  });
});
