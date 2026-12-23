import { describe, expect, test } from 'bun:test';
import { kidsLockedPath } from '../../src/client/app/kids-lock.tsx';

describe('telas fora do perfil infantil', () => {
  test('catálogos, domínio público, navegar num addon, Commons e PeerTube', () => {
    for (const p of ['/descobrir', '/public-domain', '/addons/abc', '/commons/File:x.webm', '/peertube/host/uuid']) expect(kidsLockedPath(p)).toBe(true);
  });

  test('busca, início, biblioteca, NASA e a tela de instalar addons continuam', () => {
    for (const p of ['/', '/search', '/library', '/nasa/abc', '/addons', '/descobrir-mais']) expect(kidsLockedPath(p)).toBe(false);
  });
});
