import { type FetchFn, fetchCapped, fetchHeaders, makeFetch } from '../public-http.ts';
import { SourceError } from '../sources/types.ts';
import { assertPublicUrl } from './guard.ts';
import { type IptvEntry, looksLikeM3u, parseM3u } from './m3u.ts';

const http = makeFetch();
/** Só para testes: troca o `fetch` por um falso (nunca sai da rede durante `bun test`). */
export const setIptvFetchForTests = (next?: FetchFn): void => http.set(next);

const PLAYLIST_MAX_BYTES = 40 * 1024 * 1024;
const THUMB_MAX_BYTES = 1024 * 1024;
const HEADERS_TIMEOUT_MS = 15_000;
const PLAYLIST_TIMEOUT_MS = 45_000;
const MAX_HOPS = 4;
/** Teto de canais por lista: a lista mundial do iptv-org passa de 10 mil e a tela não pagina canal de fonte. */
export const MAX_CHANNELS = 3000;

const withinHops = async <T>(start: string, run: (url: string) => Promise<T | URL>): Promise<T> => {
  let url = start;
  for (let hop = 0; hop <= MAX_HOPS; hop++) {
    const next = await run((await assertPublicUrl(url)).href);
    if (!(next instanceof URL)) return next;
    url = next.href;
  }
  throw new SourceError('redirecionamentos demais', 502);
};

const redirectOf = (res: { status: number; headers: Headers }, from: string): URL | null => {
  const location = res.status >= 300 && res.status < 400 ? res.headers.get('location') : null;
  if (!location) return null;
  try {
    return new URL(location, from);
  } catch {
    return null;
  }
};

/** GET com cabeçalhos primeiro (o corpo segue como stream). Cada salto de redirect passa de novo pela barreira de SSRF. */
export const guardedStream = (url: string, init: RequestInit = {}): Promise<{ res: Response; finalUrl: string }> =>
  withinHops(url, async (current) => {
    const res = await fetchHeaders(http.get(), current, init, HEADERS_TIMEOUT_MS).catch(() => {
      throw new SourceError('não foi possível falar com o servidor do canal agora', 502);
    });
    const next = redirectOf(res, current);
    if (next) {
      void res.body?.cancel().catch(() => undefined);
      return next;
    }
    return { res, finalUrl: current };
  });

const guardedCapped = (url: string, maxBytes: number, timeoutMs: number) =>
  withinHops(url, async (current) => {
    const res = await fetchCapped(http.get(), current, { headers: { Accept: '*/*' } }, timeoutMs, maxBytes).catch(() => {
      throw new SourceError('não foi possível falar com o servidor agora', 502);
    });
    return redirectOf(res, current) ?? { ...res, finalUrl: current };
  });

/** Lê o corpo (teto de bytes) de uma resposta já aberta; null se passar do teto. */
export const readText = async (res: Response, maxBytes: number): Promise<string | null> => {
  const reader = res.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
};

export const fetchPlaylist = async (url: string): Promise<{ entries: IptvEntry[]; finalUrl: string }> => {
  const res = await guardedCapped(url, PLAYLIST_MAX_BYTES, PLAYLIST_TIMEOUT_MS);
  if (res.status === 404) throw new SourceError('lista não encontrada nesse endereço', 404);
  if (res.status < 200 || res.status >= 300) throw new SourceError(`o servidor da lista respondeu ${res.status}`, 502);
  if (!res.bytes) throw new SourceError('a lista passa de 40 MB', 502);
  const text = new TextDecoder().decode(res.bytes);
  if (!looksLikeM3u(text)) throw new SourceError('o endereço não devolveu uma lista M3U (deve começar com #EXTM3U)', 400);
  const entries = parseM3u(text, MAX_CHANNELS);
  if (entries.length === 0) throw new SourceError('a lista não tem nenhum canal http(s)', 400);
  return { entries, finalUrl: res.finalUrl };
};

const JSON_MAX_BYTES = 40 * 1024 * 1024;

/** GET JSON de um painel. Erro de rede, corpo grande demais ou texto que não é JSON viram mensagem nossa (o corpo cru nunca sai daqui). */
export const fetchJson = async (url: string): Promise<unknown> => {
  const res = await guardedCapped(url, JSON_MAX_BYTES, PLAYLIST_TIMEOUT_MS);
  if (res.status === 401 || res.status === 403) throw new SourceError('usuário ou senha não aceitos pelo servidor', 400);
  if (res.status < 200 || res.status >= 300) throw new SourceError(`o servidor respondeu ${res.status}`, 502);
  if (!res.bytes) throw new SourceError('resposta grande demais do servidor', 502);
  try {
    return JSON.parse(new TextDecoder().decode(res.bytes)) as unknown;
  } catch {
    throw new SourceError('o endereço não parece um servidor IPTV (Xtream Codes)', 400);
  }
};

const isImage = (bytes: Uint8Array): boolean => (bytes[0] === 0xff && bytes[1] === 0xd8) || (bytes[0] === 0x89 && bytes[1] === 0x50);

/** Logo do canal (jpeg/png; SVG e o resto ficam de fora, o `saveThumb` também só aceita estes). */
export const downloadThumb = async (url: string): Promise<Uint8Array | null> => {
  const res = await guardedCapped(url, THUMB_MAX_BYTES, 10_000).catch(() => null);
  return res && res.status === 200 && res.bytes && res.bytes.length > 0 && isImage(res.bytes) ? res.bytes : null;
};
