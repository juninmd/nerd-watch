import { afterEach, describe, expect, test } from 'bun:test';
import { needsPinToSwitch, pinHeaders, rememberPin, setPinKnown, validPin } from '../../src/client/app/house-pin.ts';

const profiles = [
  { id: 'default', name: 'Principal', main: true },
  { id: 'leo', name: 'Leo', main: false, kids: true },
  { id: 'mia', name: 'Mia', main: false, kids: true },
  { id: 'ana', name: 'Ana', main: false, kids: false },
];

afterEach(() => setPinKnown(false));

describe('PIN da casa no cliente', () => {
  test('só pede para sair de um perfil infantil para um que não é, e só com PIN definido', () => {
    expect(needsPinToSwitch(profiles, 'leo', 'default')).toBe(false);
    setPinKnown(true);
    expect(needsPinToSwitch(profiles, 'leo', 'default')).toBe(true);
    expect(needsPinToSwitch(profiles, 'leo', 'ana')).toBe(true);
    expect(needsPinToSwitch(profiles, 'leo', 'mia')).toBe(false);
    expect(needsPinToSwitch(profiles, 'ana', 'leo')).toBe(false);
    expect(needsPinToSwitch(profiles, 'leo', 'leo')).toBe(false);
  });

  test('o PIN digitado vai no cabeçalho e some quando a casa tira o PIN', () => {
    setPinKnown(true);
    rememberPin('2468');
    expect(pinHeaders()).toEqual({ 'X-NW-Pin': '2468' });
    setPinKnown(false);
    expect(pinHeaders()).toEqual({});
    expect(validPin('1234')).toBe(true);
    expect(validPin('12a4')).toBe(false);
  });
});
