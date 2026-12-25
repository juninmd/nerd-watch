import { describe, expect, test } from 'bun:test';
import { isPublicPath } from '../../src/server/http/access.ts';

describe('isPublicPath: callbacks OAuth', () => {
  test('GET de callback do Drive e das fontes é público (a navegação cross-site não manda cookie SameSite=Strict)', () => {
    expect(isPublicPath('GET', '/api/drive/oauth/callback', '/api/drive/oauth/callback')).toBe(true);
    expect(isPublicPath('GET', '/api/sources/dropbox/oauth/callback', '/api/sources/dropbox/oauth/callback')).toBe(true);
  });

  test('método ou caminho fora da allowlist continua protegido', () => {
    expect(isPublicPath('POST', '/api/drive/oauth/callback', '/api/drive/oauth/callback')).toBe(false);
    expect(isPublicPath('GET', '/api/sources/../oauth/callback', '/api/sources/../oauth/callback')).toBe(false);
    expect(isPublicPath('GET', '/api/library', '/api/library')).toBe(false);
    expect(isPublicPath('GET', '/api/health', '/api/health')).toBe(true);
  });
});
