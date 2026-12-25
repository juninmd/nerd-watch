import { describe, expect, test } from 'bun:test';
import { serverOrigin } from '../../tizen/address.js';

describe('endereço digitado na TV', () => {
  test('aceita só o IP e a porta, que é o que se digita com o controle', () => {
    expect(serverOrigin(' 192.168.0.10:7799 ')).toBe('http://192.168.0.10:7799');
    expect(serverOrigin('https://tv.exemplo.com/abc?x=1')).toBe('https://tv.exemplo.com');
  });

  test('recusa vazio, outro protocolo e texto solto', () => {
    expect(serverOrigin('')).toBeNull();
    expect(serverOrigin(null)).toBeNull();
    expect(serverOrigin('javascript://alert(1)')).toBeNull();
    expect(serverOrigin('meu servidor')).toBeNull();
  });
});
