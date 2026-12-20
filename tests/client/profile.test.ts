import { describe, expect, test } from 'bun:test';
import {
  activeProfile,
  needsPicker,
  PROFILE_GONE,
  PROFILE_KEY,
  readProfile,
  scopedKey,
  scopedStorage,
  withProfileHeader,
  writeProfile,
} from '../../src/client/app/profile.ts';

const memory = () => {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k),
  };
};

const BASE = 'http://localhost:5173/#/';
const ana = { id: 'a1b2c3d4', name: 'Ana', main: false };
const main = { id: 'default', name: 'Principal', main: true };

describe('perfil guardado no aparelho', () => {
  test('sem nada, com valor estranho ou com armazenamento bloqueado vale o principal', () => {
    const s = memory();
    expect(readProfile(s)).toBe('default');
    s.setItem(PROFILE_KEY, '../../x');
    expect(readProfile(s)).toBe('default');
    expect(
      readProfile({
        getItem: () => {
          throw new Error('bloqueado');
        },
      }),
    ).toBe('default');
  });

  test('gravar o principal limpa a chave; outro perfil fica guardado', () => {
    const s = memory();
    writeProfile(s, ana.id);
    expect(readProfile(s)).toBe(ana.id);
    writeProfile(s, 'default');
    expect(s.map.has(PROFILE_KEY)).toBe(false);
  });
});

describe('posições separadas por perfil', () => {
  test('o principal mantém as chaves de sempre; os outros ganham sufixo', () => {
    expect(scopedKey('nw.playback', 'default')).toBe('nw.playback');
    expect(scopedKey('nw.playback', ana.id)).toBe(`nw.playback@${ana.id}`);
  });

  test('o que um perfil grava o outro não lê', () => {
    const s = memory();
    scopedStorage(s, 'default').setItem('nw.playback', 'principal');
    scopedStorage(s, ana.id).setItem('nw.playback', 'ana');
    expect(scopedStorage(s, 'default').getItem('nw.playback')).toBe('principal');
    expect(scopedStorage(s, ana.id).getItem('nw.playback')).toBe('ana');
  });
});

describe('"Quem está assistindo?"', () => {
  test('só pergunta com mais de um perfil e uma vez por sessão', () => {
    expect(needsPicker([main], false)).toBe(false);
    expect(needsPicker([main, ana], false)).toBe(true);
    expect(needsPicker([main, ana], true)).toBe(false);
  });

  test('perfil apagado em outro aparelho cai no principal', () => {
    expect(activeProfile([main, ana], ana.id)?.name).toBe('Ana');
    expect(activeProfile([main], ana.id)?.name).toBe('Principal');
  });
});

describe('cabeçalho X-NW-Profile', () => {
  const capture = (status = 200, body: unknown = {}) => {
    const seen: Array<{ url: string; header: string | null }> = [];
    const fetchFn = async (input: RequestInfo | URL, init?: RequestInit) => {
      const req = new Request(
        new URL(typeof input === 'string' ? input : input instanceof URL ? input.href : input.url, BASE),
        init ?? (input instanceof Request ? input : undefined),
      );
      seen.push({ url: req.url, header: req.headers.get('x-nw-profile') });
      return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
    };
    return { seen, fetchFn };
  };

  test('vai nas chamadas /api do mesmo endereço, mantendo os outros cabeçalhos', async () => {
    const { seen, fetchFn } = capture();
    let contentType = null as string | null;
    const wrapped = withProfileHeader(
      async (input, init) => {
        contentType = new Headers(init?.headers).get('content-type');
        return fetchFn(input, init);
      },
      BASE,
      () => ana.id,
      () => undefined,
    );
    await wrapped('/api/library', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    expect(seen[0]?.header).toBe(ana.id);
    expect(contentType).toBe('application/json');
  });

  test('nunca vai para outro site, nem fora de /api, nem para o principal', async () => {
    const { seen, fetchFn } = capture();
    await withProfileHeader(
      fetchFn,
      BASE,
      () => ana.id,
      () => undefined,
    )('https://api.themoviedb.org/3/movie/1');
    await withProfileHeader(
      fetchFn,
      BASE,
      () => ana.id,
      () => undefined,
    )('/assets/app.js');
    await withProfileHeader(
      fetchFn,
      BASE,
      () => 'default',
      () => undefined,
    )('/api/library');
    expect(seen.map((s) => s.header)).toEqual([null, null, null]);
  });

  test('funciona com Request pronto', async () => {
    const { seen, fetchFn } = capture();
    await withProfileHeader(
      fetchFn,
      BASE,
      () => ana.id,
      () => undefined,
    )(new Request(new URL('/api/playback', BASE)));
    expect(seen[0]?.header).toBe(ana.id);
  });

  test('perfil apagado no servidor avisa uma vez; outro 409 não', async () => {
    let gone = 0;
    const gonePlease = capture(409, { error: 'x', code: PROFILE_GONE });
    const res = await withProfileHeader(
      gonePlease.fetchFn,
      BASE,
      () => ana.id,
      () => gone++,
    )('/api/library');
    expect(gone).toBe(1);
    // A resposta continua legível para quem chamou.
    expect(((await res.json()) as { code: string }).code).toBe(PROFILE_GONE);
    const conflict = capture(409, { error: 'título já está na lista' });
    await withProfileHeader(
      conflict.fetchFn,
      BASE,
      () => ana.id,
      () => gone++,
    )('/api/library');
    expect(gone).toBe(1);
  });
});
