import { describe, expect, test } from 'bun:test';
import { Hono } from 'hono';
import { createAccess } from '../../src/server/http/access-guard.ts';
import { BAD_JOIN_WINDOW_MS, createRooms, expectedPosition, HOST_TIMEOUT_MS, MAX_MEMBERS, MEMBER_TIMEOUT_MS, parseMedia, PartyError, STATE_MIN_GAP_MS } from '../../src/server/party/rooms.ts';
import { createPartyRoutes, PARTY_COOKIE, partyGuestAllowed } from '../../src/server/routes/party.ts';

const clock = (start = 1_000_000) => {
  let t = start;
  return { now: () => t, tick: (ms: number) => (t += ms) };
};
let seq = 0;
const random = (bytes: number) => `${String(++seq).padStart(4, '0')}`.padEnd(bytes === 9 ? 12 : 43, 'x');
const media = { src: '/api/telegram/channels/c1/items/42/play?file=1', title: 'Metropolis' };

describe('salas do assistir junto', () => {
  test('convite certo entra, errado não, e o estado anda com o relógio', () => {
    const c = clock();
    const rooms = createRooms({ now: c.now, random });
    const room = rooms.create(media, 'Antonio', { position: 10, playing: true });
    expect(() => rooms.join(room.id, 'errado', 'Bia')).toThrow(PartyError);
    const bia = rooms.join(room.id, room.secret, 'Bia');
    c.tick(5000);
    const snap = rooms.snapshot(room.id, bia.memberKey, 0);
    expect(expectedPosition(snap.state, snap.now)).toBeCloseTo(15, 5);
    expect(snap.members.map((m) => [m.name, m.host, m.you])).toEqual([
      ['Antonio', true, false],
      ['Bia', false, true],
    ]);
    expect(snap.messages.map((m) => m.text)).toEqual(['Antonio abriu a sessão', 'Bia entrou']);
  });

  test('pausar vira aviso na conversa e nova versão; quem não é da sala não mexe', () => {
    const c = clock();
    const rooms = createRooms({ now: c.now, random });
    const room = rooms.create(media, 'Antonio', { position: 0, playing: true });
    const bia = rooms.join(room.id, room.secret, 'Bia');
    const next = rooms.setState(room.id, bia.memberKey, { playing: false, position: 30, rate: 1 });
    expect(next).toMatchObject({ playing: false, position: 30, version: 2, by: 'Bia' });
    expect(rooms.snapshot(room.id, room.memberKey, 2).messages.map((m) => m.text)).toEqual(['Bia pausou']);
    expect(() => rooms.setState(room.id, 'chave-de-ninguem', { playing: true, position: 0, rate: 1 })).toThrow(PartyError);
  });

  test('chat com limite de ritmo e tamanho', () => {
    const c = clock();
    const rooms = createRooms({ now: c.now, random });
    const room = rooms.create(media, 'Antonio', { position: 0, playing: false });
    rooms.say(room.id, room.memberKey, 'oi');
    expect(() => rooms.say(room.id, room.memberKey, 'de novo já')).toThrow(/devagar/);
    c.tick(500);
    expect(rooms.say(room.id, room.memberKey, 'agora vai').text).toBe('agora vai');
  });

  test('quem some sai; anfitrião sumido ou saindo encerra a sala', () => {
    const c = clock();
    const rooms = createRooms({ now: c.now, random });
    const room = rooms.create(media, 'Antonio', { position: 0, playing: false });
    const bia = rooms.join(room.id, room.secret, 'Bia');
    c.tick(MEMBER_TIMEOUT_MS - 1000);
    rooms.snapshot(room.id, room.memberKey, 0);
    c.tick(2000);
    expect(rooms.isMember(room.id, bia.memberKey)).toBe(false);
    expect(rooms.snapshot(room.id, room.memberKey, 0).messages.at(-1)?.text).toBe('Bia saiu');
    // Anfitrião com a aba em segundo plano por alguns minutos não derruba a sala; sumido de vez, encerra.
    c.tick(MEMBER_TIMEOUT_MS * 3);
    expect(rooms.snapshot(room.id, room.memberKey, 0).members).toHaveLength(1);
    c.tick(HOST_TIMEOUT_MS + 1);
    expect(() => rooms.snapshot(room.id, room.memberKey, 0)).toThrow(/terminou/);
    const again = rooms.create(media, 'Antonio', { position: 0, playing: false });
    rooms.leave(again.id, again.memberKey);
    expect(rooms.size()).toBe(0);
  });

  test('limites: pessoas por sala, nome repetido, convite errado e ritmo de comandos', () => {
    const c = clock();
    const rooms = createRooms({ now: c.now, random });
    const room = rooms.create(media, 'Antonio', { position: 0, playing: false });
    expect(() => rooms.join(room.id, room.secret, 'antonio')).toThrow(/esse nome/);
    for (let i = 1; i < MAX_MEMBERS; i++) rooms.join(room.id, room.secret, `P${i}`);
    expect(() => rooms.join(room.id, room.secret, 'Sobra')).toThrow(/já tem 8/);
    const other = rooms.create(media, 'Outro', { position: 0, playing: false });
    for (let i = 0; i < 20; i++) expect(() => rooms.join(other.id, 'x', 'Bia')).toThrow(/inválido/);
    expect(() => rooms.join(other.id, 'x', 'Bia')).toThrow(/espere um minuto/);
    // Lixo de terceiros não tranca a sala: o convite certo entra, e a contagem some com o tempo.
    expect(rooms.join(other.id, other.secret, 'Bia').memberKey).toBeTruthy();
    c.tick(BAD_JOIN_WINDOW_MS + 1);
    expect(() => rooms.join(other.id, 'x', 'Cadu')).toThrow(/inválido/);
    rooms.setState(other.id, other.memberKey, { playing: true, position: 0, rate: 1 });
    expect(() => rooms.setState(other.id, other.memberKey, { playing: false, position: 0, rate: 1 })).toThrow(/devagar/);
    c.tick(STATE_MIN_GAP_MS);
    for (const position of [100, 200, 300]) {
      rooms.setState(other.id, other.memberKey, { playing: false, position, rate: 1 });
      c.tick(STATE_MIN_GAP_MS);
    }
    const jumps = rooms.snapshot(other.id, other.memberKey, 0).messages.filter((m) => m.text === 'Outro pulou o vídeo');
    expect(jumps).toHaveLength(1);
  });

  test('só vídeo que o convidado consegue abrir', () => {
    for (const src of ['/api/torrent/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/stream/0', '/api/telegram/channels/7/items/local%3Aa.mp4/play', '/api/media/7/9/live?audio=1&start=30']) {
      expect(parseMedia({ src, title: 'A' }).src).toBe(src);
    }
    expect(parseMedia({ src: 'https://archive.org/download/x/x.mp4', title: 'A' }).src).toBe('https://archive.org/download/x/x.mp4');
    // Rota que não entrega vídeo nunca vira a sala, nem que um item da biblioteca aponte para ela (o convidado leria).
    const refused = ['/api/backup', '/api/library?x=1', '/api/telegram/channels/7/items/9/thumb', '/api/torrent/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/stream/0/../../backup', '/api/media/7%2f..%2f/9/file'];
    for (const src of [...refused, 'blob:http://localhost/abc', 'http://example.com/a.mp4', '/api/../etc', 'javascript:alert(1)', '/outra/coisa', '//evil.example/a.mp4', 'data:video/mp4;base64,AA']) {
      expect(() => parseMedia({ src, title: 'A' })).toThrow(PartyError);
    }
  });
});

describe('convidado com acesso remoto ligado', () => {
  const setup = () => {
    const rooms = createRooms();
    const access = createAccess({ token: 'token-de-acesso-bem-longo', trustProxy: false, allowGuest: (c) => partyGuestAllowed(rooms, c) });
    const app = new Hono();
    app.use('*', access.guard);
    app.route('/api/party', createPartyRoutes(rooms, { trustProxy: false }));
    app.get('/api/telegram/channels/c1/items/42/play', (c) => c.text('bytes do vídeo'));
    app.get('/api/library', (c) => c.json({ items: ['segredo'] }));
    const owner = { Authorization: 'Bearer token-de-acesso-bem-longo', 'Content-Type': 'application/json' };
    return { rooms, app, owner };
  };

  test('entra pelo convite, vê o vídeo da sala e nada mais', async () => {
    const { app, owner } = setup();
    const created = await app.request('/api/party', { method: 'POST', headers: owner, body: JSON.stringify({ media, name: 'Antonio', position: 0, playing: false }) });
    expect(created.status).toBe(201);
    const room = (await created.json()) as { id: string; secret: string };

    // Sem convite, nem criar sala nem ver a biblioteca.
    expect((await app.request('/api/party', { method: 'POST', body: '{}' })).status).toBe(401);
    const joinRes = await app.request(`/api/party/${room.id}/join`, { method: 'POST', body: JSON.stringify({ secret: room.secret, name: 'Bia' }) });
    expect(joinRes.status).toBe(201);
    const { memberKey } = (await joinRes.json()) as { memberKey: string };
    const cookie = (joinRes.headers.get('set-cookie') ?? '').split(';')[0] as string;
    expect(cookie.startsWith(`${PARTY_COOKIE}=`)).toBe(true);

    const guest = { 'X-NW-Party': memberKey, Cookie: cookie };
    expect((await app.request(`/api/party/${room.id}`, { headers: guest })).status).toBe(200);
    expect(await (await app.request('/api/telegram/channels/c1/items/42/play?file=1', { headers: guest })).text()).toBe('bytes do vídeo');
    // Outro vídeo, outra busca, outra rota: negados.
    expect((await app.request('/api/telegram/channels/c1/items/42/play?file=2', { headers: guest })).status).toBe(401);
    expect((await app.request('/api/library', { headers: guest })).status).toBe(401);
    expect((await app.request('/api/party', { method: 'POST', headers: { ...guest, 'Content-Type': 'application/json' }, body: JSON.stringify({ media, name: 'X' }) })).status).toBe(401);
  });

  test('convite errado não abre nada', async () => {
    const { app, owner } = setup();
    const room = (await (
      await app.request('/api/party', { method: 'POST', headers: owner, body: JSON.stringify({ media, name: 'Antonio' }) })
    ).json()) as { id: string };
    const res = await app.request(`/api/party/${room.id}/join`, { method: 'POST', body: JSON.stringify({ secret: 'chute', name: 'Bia' }) });
    expect(res.status).toBe(403);
    expect(res.headers.get('set-cookie')).toBeNull();
  });
});
