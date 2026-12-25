import { describe, expect, test } from 'bun:test';
import { Hono } from 'hono';
import { parseSessionDays } from '../../src/server/http/access.ts';
import { createAccess, SECURE_SESSION_COOKIE, SESSION_COOKIE } from '../../src/server/http/access-guard.ts';

// Token falso: só existe neste arquivo de teste.
const TOKEN = 'fake-token-0123456789';
const DAY = 86_400_000;

const build = (clock: { t: number }, sessionDays?: number) => {
  const access = createAccess({ token: TOKEN, trustProxy: false, now: () => clock.t, sessionDays });
  const app = new Hono();
  app.use('*', access.guard);
  app.route('/', access.routes);
  app.get('/api/search', (c) => c.json({ results: [] }));
  return app;
};

const login = async (app: Hono, base = 'http://nerd.test') => {
  const res = await app.request(
    new Request(`${base}/login`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `token=${TOKEN}` }),
  );
  const line = res.headers.getSetCookie().find((c) => c.startsWith(`${SESSION_COOKIE}=`) || c.startsWith(`${SECURE_SESSION_COOKIE}=`)) ?? '';
  return line.split(';')[0] ?? '';
};
const search = (app: Hono, cookie: string) => app.request('http://nerd.test/api/search', { headers: { Cookie: cookie } });

describe('sessão com prazo', () => {
  test('vale por 7 dias e cai em 7 dias + 1 ms', async () => {
    const clock = { t: 1_800_000_000_000 };
    const app = build(clock);
    const cookie = await login(app);
    clock.t += 7 * DAY - 1;
    expect((await search(app, cookie)).status).toBe(200);
    clock.t += 2;
    expect((await search(app, cookie)).status).toBe(401);
  });

  test('mexer na data ou na assinatura invalida o cookie', async () => {
    const clock = { t: 1_800_000_000_000 };
    const app = build(clock);
    const cookie = await login(app);
    const [name, value] = cookie.split('=') as [string, string];
    const [exp, mac] = value.split('.') as [string, string];
    const later = (Number.parseInt(exp, 36) + 30 * DAY).toString(36);
    expect((await search(app, `${name}=${later}.${mac}`)).status).toBe(401);
    const flipped = `${mac.slice(0, -1)}${mac.endsWith('A') ? 'B' : 'A'}`;
    expect((await search(app, `${name}=${exp}.${flipped}`)).status).toBe(401);
    expect((await search(app, cookie)).status).toBe(200);
  });

  test('logout continua derrubando todas as sessões', async () => {
    const clock = { t: 1_800_000_000_000 };
    const app = build(clock);
    const a = await login(app);
    const b = await login(app);
    await app.request('http://nerd.test/logout', { method: 'POST', headers: { Cookie: a } });
    expect((await search(app, b)).status).toBe(401);
  });

  test('com menos de 1/4 do prazo sobrando, o uso renova o cookie', async () => {
    const clock = { t: 1_800_000_000_000 };
    const app = build(clock, 8);
    const cookie = await login(app);
    clock.t += 5 * DAY;
    expect((await search(app, cookie)).headers.getSetCookie()).toEqual([]);
    clock.t += 2 * DAY;
    const renewed = (await search(app, cookie)).headers.getSetCookie()[0] ?? '';
    expect(renewed).toContain('Max-Age=691200');
    clock.t += 7 * DAY;
    expect((await search(app, renewed.split(';')[0] ?? '')).status).toBe(200);
  });

  test('em https o cookie usa o nome __Host- com Secure, Path=/ e Max-Age', async () => {
    const app = build({ t: 1_800_000_000_000 });
    const res = await app.request(
      new Request('https://nerd.test/login', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `token=${TOKEN}` }),
    );
    const line = res.headers.getSetCookie()[0] ?? '';
    expect(line).toStartWith(`${SECURE_SESSION_COOKIE}=`);
    for (const part of ['Secure', 'Path=/', 'Max-Age=604800', 'HttpOnly']) expect(line).toContain(part);
    expect(line).not.toContain('Domain');
  });

  test('ACCESS_SESSION_DAYS: 1 a 90; o resto volta para 7', () => {
    expect(parseSessionDays('30')).toBe(30);
    expect(parseSessionDays(' 90 ')).toBe(90);
    for (const raw of [undefined, '', 'abc', '0', '91', '7.5', '-3']) expect(parseSessionDays(raw)).toBe(7);
  });
});
