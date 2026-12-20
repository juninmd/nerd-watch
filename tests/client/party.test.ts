import { describe, expect, test } from 'bun:test';
import type { PartySnapshotDto } from '../../src/client/api/party.ts';
import { createPartySession, type PartyApi, POLL_MS, SEND_DEBOUNCE_MS } from '../../src/client/party/party-session.ts';
import { betterClock, clockSample, inviteLink, parseInvite, reconcile, shareableSrc, targetPosition } from '../../src/client/party/party-sync.ts';

const state = (patch: Partial<PartySnapshotDto['state']> = {}) => ({ playing: true, position: 100, rate: 1, at: 50_000, version: 1, by: 'Ana', ...patch });

describe('regras de sincronia', () => {
  test('posição esperada anda com o relógio só tocando', () => {
    expect(targetPosition(state(), 52_000)).toBe(102);
    expect(targetPosition(state({ playing: false }), 52_000)).toBe(100);
    expect(targetPosition(state({ rate: 2 }), 51_000)).toBe(102);
  });

  test('relógio pelo meio da ida e volta, ficando com a medida mais rápida', () => {
    const a = clockSample(1000, 1200, 5100);
    expect(a).toEqual({ offset: 4000, rtt: 200 });
    const b = clockSample(2000, 2050, 6030);
    expect(betterClock(a, b)).toBe(b);
    expect(betterClock(b, a)).toBe(b);
  });

  test('mudança combinada corrige diferença pequena; deriva só corrige diferença grande', () => {
    const local = { currentTime: 100.8, paused: false, rate: 1, duration: 3600 };
    expect(reconcile(local, state(), 50_000, true).seek).toBe(100);
    expect(reconcile(local, state(), 50_000, false).seek).toBeNull();
    expect(reconcile({ ...local, currentTime: 98 }, state(), 50_000, false).seek).toBe(100);
    expect(reconcile({ ...local, paused: true }, state(), 50_000, false).play).toBe(true);
    expect(reconcile(local, state({ playing: false }), 50_000, false).play).toBe(false);
    // Nunca pede um ponto depois do fim.
    expect(reconcile({ ...local, duration: 90 }, state(), 50_000, true).seek).toBeCloseTo(89.75);
  });

  test('convite: formato exato, segredo no fragmento', () => {
    const id = 'AbCdEfGh_-12';
    const secret = 'S'.repeat(43);
    const link = inviteLink('https://nw.exemplo.com', id, secret);
    expect(link).toBe(`https://nw.exemplo.com/#/party/${id}/${secret}`);
    expect(parseInvite(new URL(link).hash)).toEqual({ id, secret });
    expect(parseInvite('#/party/curto/x')).toBeNull();
    expect(parseInvite(`#/party/${id}/${secret}/mais`)).toBeNull();
  });

  test('vídeo compartilhável: caminho do servidor, loopback do desktop, https de fora; blob não', () => {
    const origin = 'https://nw.exemplo.com';
    const hash = 'a'.repeat(40);
    expect(shareableSrc(`/api/torrent/${hash}/stream/1?f=2`, origin)).toBe(`/api/torrent/${hash}/stream/1?f=2`);
    expect(shareableSrc(`${origin}/api/telegram/channels/3/items/9/play`, origin)).toBe('/api/telegram/channels/3/items/9/play');
    // Outra porta do loopback é outro programa, e rota que não é de vídeo (backup) nunca vai para a sala.
    expect(shareableSrc(`http://127.0.0.1:41234/api/torrent/${hash}/stream/1`, origin)).toBeNull();
    expect(shareableSrc('/api/backup', origin)).toBeNull();
    expect(shareableSrc('https://archive.org/download/a/a.mp4', origin)).toBe('https://archive.org/download/a/a.mp4');
    expect(shareableSrc('blob:https://nw.exemplo.com/abc', origin)).toBeNull();
    expect(shareableSrc('http://outro.site/a.mp4', origin)).toBeNull();
    expect(shareableSrc('https://nw.exemplo.com/assets/a.js', origin)).toBeNull();
  });
});

/** `<video>` de mentira: só o que a sessão usa, com eventos de verdade. */
class FakeVideo extends EventTarget {
  currentTime = 0;
  paused = true;
  playbackRate = 1;
  duration = 3600;
  readyState = 4;
  async play() {
    this.paused = false;
    this.dispatchEvent(new Event('play'));
  }
  pause() {
    this.paused = true;
    this.dispatchEvent(new Event('pause'));
  }
  seek(t: number) {
    this.currentTime = t;
    this.dispatchEvent(new Event('seeked'));
  }
}

const harness = (snap: () => PartySnapshotDto) => {
  let t = 100_000;
  const timers: Array<{ at: number; fn: () => void }> = [];
  const puts: Array<{ playing: boolean; position: number }> = [];
  const api: PartyApi = {
    get: async () => snap(),
    put: async (_id, _key, s) => {
      puts.push({ playing: s.playing, position: s.position });
      return state({ ...s, at: t, version: 99 });
    },
    say: async () => ({ id: 50, from: 'Eu', text: 'oi', at: t, system: false }),
    leave: async () => undefined,
  };
  const video = new FakeVideo();
  const session = createPartySession({
    id: 'AbCdEfGh_-12',
    memberKey: 'k'.repeat(43),
    video: () => video as unknown as HTMLVideoElement,
    onChange: () => undefined,
    api,
    now: () => t,
    setTimer: (fn, ms) => {
      const h = { at: t + ms, fn };
      timers.push(h);
      return h;
    },
    clearTimer: (h) => {
      const i = timers.indexOf(h as (typeof timers)[number]);
      if (i >= 0) timers.splice(i, 1);
    },
  });
  const advance = async (ms: number) => {
    t += ms;
    for (;;) {
      const due = timers.filter((x) => x.at <= t).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      timers.splice(timers.indexOf(due), 1);
      due.fn();
      await Bun.sleep(0);
    }
    await Bun.sleep(0);
  };
  return { video, session, puts, advance, now: () => t };
};

describe('sessão no navegador', () => {
  test('entra no ponto da sala e dá play junto, sem devolver o próprio acerto para a sala', async () => {
    let now = 0;
    const h = harness(() => ({ now, media: { src: '/api/x', title: 'X' }, state: state({ at: now - 2000, position: 30 }), messages: [], members: [] }));
    now = h.now();
    await h.advance(0);
    expect(h.video.paused).toBe(false);
    expect(h.video.currentTime).toBeCloseTo(32, 0);
    await h.advance(SEND_DEBOUNCE_MS + 10);
    expect(h.puts).toEqual([]);
  });

  test('pausa da pessoa vai para a sala uma vez só', async () => {
    let now = 0;
    const h = harness(() => ({ now, media: { src: '/api/x', title: 'X' }, state: state({ at: now, position: 10 }), messages: [], members: [] }));
    now = h.now();
    await h.advance(0);
    await h.advance(2000);
    h.video.pause();
    h.video.seek(40);
    await h.advance(SEND_DEBOUNCE_MS + 10);
    expect(h.puts).toEqual([{ playing: false, position: 40 }]);
  });

  test('play da pessoa não é desfeito pela volta que chega antes de ele ir para a sala', async () => {
    let now = 0;
    let room = state({ at: 0, position: 134, playing: false, version: 1 });
    const h = harness(() => ({ now, media: { src: '/api/x', title: 'X' }, state: room, messages: [], members: [] }));
    now = h.now();
    await h.advance(0);
    expect(h.video.paused).toBe(true);
    await h.advance(POLL_MS - 50);
    await h.video.play();
    // A volta do polling cai aqui, com a sala ainda pausada.
    await h.advance(100);
    expect(h.video.paused).toBe(false);
    await h.advance(SEND_DEBOUNCE_MS);
    expect(h.puts).toEqual([{ playing: true, position: 134 }]);
    // Resposta velha (versão 1 < 99 da nossa mudança) também não volta no tempo.
    room = state({ at: now, position: 134, playing: false, version: 1 });
    await h.advance(POLL_MS * 2);
    expect(h.video.paused).toBe(false);
  });

  test('quem sai por conta própria pode entrar de novo com o mesmo convite', async () => {
    const h = harness(() => ({ now: h.now(), media: { src: '/api/x', title: 'X' }, state: state(), messages: [], members: [] }));
    await h.advance(0);
    h.session.leave('Você saiu da sessão.');
    expect(h.session.view().status).toBe('ended');
    expect(h.session.view().canRejoin).toBe(true);
  });

  test('pulo da pessoa logo depois de um acerto nosso vai para a sala', async () => {
    let now = 0;
    const h = harness(() => ({ now, media: { src: '/api/x', title: 'X' }, state: state({ at: now - 2000, position: 30 }), messages: [], members: [] }));
    now = h.now();
    await h.advance(0);
    expect(h.video.currentTime).toBeCloseTo(32, 0);
    // O seeked do nosso acerto nunca chegou; a pessoa pula para 80 e só um seeked vem, já no ponto dela.
    h.video.seek(80);
    await h.advance(SEND_DEBOUNCE_MS + 10);
    expect(h.puts.at(-1)?.position).toBe(80);
  });

  test('vídeo carregando atrasado não é pulado a cada volta', async () => {
    let now = 0;
    const h = harness(() => ({ now, media: { src: '/api/x', title: 'X' }, state: state({ at: 100_000, position: 10 }), messages: [], members: [] }));
    now = h.now();
    await h.advance(0);
    const seeks: number[] = [];
    h.video.addEventListener('seeked', () => seeks.push(h.video.currentTime));
    h.video.readyState = 2;
    h.video.currentTime = 5;
    await h.advance(POLL_MS * 3);
    expect(h.video.currentTime).toBe(5);
    h.video.readyState = 4;
    await h.advance(POLL_MS);
    expect(h.video.currentTime).toBe(10);
  });

  test('sala encerrada termina a tela com o motivo', async () => {
    const { PartyApiError } = await import('../../src/client/api/party.ts');
    let views: string[] = [];
    const session = createPartySession({
      id: 'AbCdEfGh_-12',
      memberKey: 'k'.repeat(43),
      video: () => null,
      onChange: (v) => views.push(v.status),
      api: {
        get: async () => {
          throw new PartyApiError('esta sessão terminou', 410);
        },
        put: async () => state(),
        say: async () => ({ id: 1, from: '', text: '', at: 0, system: false }),
        leave: async () => undefined,
      },
      setTimer: () => 0,
      clearTimer: () => undefined,
    });
    await Bun.sleep(0);
    expect(views.at(-1)).toBe('ended');
    expect(session.view().endedReason).toBe('A sessão terminou: quem abriu encerrou ou fechou o vídeo.');
    expect(session.view().canRejoin).toBe(false);
    views = [];
    expect(POLL_MS).toBe(1000);
  });
});
