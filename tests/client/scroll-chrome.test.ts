import { describe, expect, test } from 'bun:test';
import { isScrolled, SCROLL_CHROME_AT } from '../../src/client/app/scroll-chrome.ts';

describe('barra superior reativa à rolagem', () => {
  test('sem rolagem fica no estado transparente', () => {
    expect(isScrolled(0)).toBe(false);
    expect(isScrolled(SCROLL_CHROME_AT - 1)).toBe(false);
  });

  test('a partir do limite ganha o estado sólido e permanece nele', () => {
    expect(isScrolled(SCROLL_CHROME_AT)).toBe(true);
    expect(isScrolled(5000)).toBe(true);
  });
});
