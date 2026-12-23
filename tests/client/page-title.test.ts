import { describe, expect, test } from 'bun:test';
import { pageTitle } from '../../src/client/app/use-page-title.ts';

describe('pageTitle', () => {
  test('sem nome ainda, não mexe no rótulo da rota', () => {
    for (const name of [null, undefined, '', '  \n ']) expect(pageTitle(name)).toBeNull();
  });

  test('leva o nome do item, em uma linha', () => {
    expect(pageTitle(' Under the\n Dome ')).toBe('Under the Dome · nerd-watch');
  });

  test('nome longo é cortado sem partir um emoji ao meio', () => {
    const title = pageTitle('🎬'.repeat(200)) as string;
    expect(title).toBe(`${'🎬'.repeat(79)}… · nerd-watch`);
  });
});
