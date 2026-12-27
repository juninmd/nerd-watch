import { cleanHints, type StreamHints } from './hints.ts';

/** Segredo só deste processo: os links do proxy morrem junto com ele (são de ao vivo, ninguém os guarda). */
const KEY = crypto.getRandomValues(new Uint8Array(32));
const hmacKey = crypto.subtle.importKey('raw', KEY, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);

const b64 = (bytes: Uint8Array): string => Buffer.from(bytes).toString('base64url');

const sign = async (payload: string): Promise<string> => b64(new Uint8Array(await crypto.subtle.sign('HMAC', await hmacKey, new TextEncoder().encode(payload)))).slice(0, 22);

/** Só o que o próprio manifesto citou pode passar pelo proxy: o token assina a URL (e os cabeçalhos), então o proxy nunca vira um "abra qualquer endereço". */
export const makeToken = async (url: string, hints: StreamHints = {}): Promise<string> => {
  const payload = Buffer.from(JSON.stringify({ u: url, r: hints.referrer, a: hints.userAgent })).toString('base64url');
  return `${payload}.${await sign(payload)}`;
};

export const readToken = async (token: string): Promise<{ url: string; hints: StreamHints } | null> => {
  const [payload, mac, extra] = token.split('.');
  if (!payload || !mac || extra !== undefined) return null;
  const expected = await sign(payload);
  // Comparação em tempo constante o bastante: o MAC tem 22 caracteres fixos e não há segredo de longo prazo.
  if (mac.length !== expected.length || ![...mac].every((ch, i) => ch === expected[i])) return null;
  try {
    const body = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as { u?: unknown; r?: unknown; a?: unknown };
    if (typeof body.u !== 'string') return null;
    return { url: body.u, hints: cleanHints({ referrer: typeof body.r === 'string' ? body.r : undefined, userAgent: typeof body.a === 'string' ? body.a : undefined }) };
  } catch {
    return null;
  }
};

export const PROXY_PATH = '/api/iptv/hls';

export const isManifestType = (contentType: string | null, url: string): boolean => /mpegurl/i.test(contentType ?? '') || /\.m3u8?$/i.test(new URL(url).pathname);

export const sniffManifest = (text: string): boolean => text.replace(/^\uFEFF/, '').trimStart().startsWith('#EXTM3U');

const URI_ATTR = /URI="([^"]*)"/g;

/**
 * Reescreve cada endereço do manifesto (variantes, segmentos, chaves, legendas) para passar pelo proxy, resolvendo
 * os relativos contra a URL de onde o manifesto veio. Só http(s) é reescrito; o resto (`data:`, vazio) fica como está.
 */
export const rewriteManifest = async (text: string, baseUrl: string, hints: StreamHints = {}): Promise<string> => {
  const wrap = async (ref: string): Promise<string> => {
    let abs: URL;
    try {
      abs = new URL(ref, baseUrl);
    } catch {
      return ref;
    }
    if (abs.protocol !== 'http:' && abs.protocol !== 'https:') return ref;
    return `${PROXY_PATH}?t=${await makeToken(abs.href, hints)}`;
  };
  const lines: string[] = [];
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.trimEnd();
    if (line.trim() === '') {
      lines.push(line);
    } else if (line.startsWith('#')) {
      let out = line;
      for (const m of line.matchAll(URI_ATTR)) out = out.replace(m[0], `URI="${await wrap(m[1] ?? '')}"`);
      lines.push(out);
    } else {
      lines.push(await wrap(line.trim()));
    }
  }
  return `${lines.join('\n')}\n`;
};
