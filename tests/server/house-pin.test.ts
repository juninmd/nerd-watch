import { beforeEach, describe, expect, test } from 'bun:test';
import { Hono } from 'hono';
import { getDb, openDb, resetDbForTests } from '../../src/server/db/database.ts';
import { resetPinFailuresForTests } from '../../src/server/profiles/house-pin.ts';
import { exportBackup } from '../../src/server/repo/backup.ts';
import { createProfile } from '../../src/server/repo/profiles.ts';
import { PIN_REQUIRED } from '../../src/server/routes/profile-pin.ts';
import { profileScope, profilesRoutes } from '../../src/server/routes/profiles.ts';

beforeEach(() => {
  resetDbForTests(openDb(':memory:'));
  resetPinFailuresForTests();
});

const app = new Hono();
app.use('/api/*', profileScope);
app.route('/api/profiles', profilesRoutes);
const call = (method: string, path: string, body?: unknown, pin?: string) =>
  app.request(path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(pin ? { 'X-NW-Pin': pin } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });

describe('PIN da casa', () => {
  test('sem PIN tudo funciona como antes; com PIN, mexer nos perfis pede o PIN', async () => {
    expect(((await (await call('GET', '/api/profiles')).json()) as { pinSet: boolean }).pinSet).toBe(false);
    expect((await call('POST', '/api/profiles', { name: 'Leo', kids: true })).status).toBe(201);

    expect((await call('PUT', '/api/profiles/pin', { pin: '2468' })).status).toBe(200);
    expect(((await (await call('GET', '/api/profiles')).json()) as { pinSet: boolean }).pinSet).toBe(true);

    const blocked = await call('POST', '/api/profiles', { name: 'Ana' });
    expect(blocked.status).toBe(403);
    expect(((await blocked.json()) as { code: string }).code).toBe(PIN_REQUIRED);
    expect((await call('POST', '/api/profiles', { name: 'Ana' }, '1111')).status).toBe(403);
    expect((await call('POST', '/api/profiles', { name: 'Ana' }, '2468')).status).toBe(201);
  });

  test('conferir o PIN, trocar exige o atual e remover volta ao normal', async () => {
    await call('PUT', '/api/profiles/pin', { pin: '2468' });
    expect((await call('POST', '/api/profiles/pin/check', { pin: '2468' })).status).toBe(204);
    expect((await call('POST', '/api/profiles/pin/check', { pin: '0000' })).status).toBe(403);
    expect((await call('PUT', '/api/profiles/pin', { pin: '1357' })).status).toBe(403);
    expect((await call('PUT', '/api/profiles/pin', { pin: '1357' }, '2468')).status).toBe(200);
    expect((await call('POST', '/api/profiles/pin/check', { pin: '1357' })).status).toBe(204);
    expect((await call('PUT', '/api/profiles/pin', { pin: null }, '1357')).status).toBe(200);
    expect((await call('POST', '/api/profiles', { name: 'Bia' })).status).toBe(201);
  });

  test('PIN fora do formato é 400; cinco erros em um minuto bloqueiam com 429', async () => {
    for (const pin of ['12', '123456789', 'abcd', 1234]) expect((await call('PUT', '/api/profiles/pin', { pin })).status).toBe(400);
    await call('PUT', '/api/profiles/pin', { pin: '2468' });
    for (let i = 0; i < 5; i++) expect((await call('POST', '/api/profiles/pin/check', { pin: '0000' })).status).toBe(403);
    expect((await call('POST', '/api/profiles/pin/check', { pin: '2468' })).status).toBe(429);
  });

  test('o hash do PIN não sai na lista nem no backup', async () => {
    await call('PUT', '/api/profiles/pin', { pin: '2468' });
    createProfile(await getDb(), { name: 'Leo', kids: true });
    const raw = JSON.stringify(await (await call('GET', '/api/profiles')).json()) + JSON.stringify(exportBackup(await getDb()));
    expect(raw).not.toContain('pin_hash');
    expect(raw).not.toContain('argon2');
  });
});
