import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { SourceError } from '../sources/types.ts';

export type Resolver = (host: string) => Promise<string[]>;

const systemResolver: Resolver = async (host) => (await lookup(host, { all: true })).map((a) => a.address);
let resolver: Resolver = systemResolver;
/** Só para testes: troca o DNS por um falso (nunca sai da rede durante `bun test`). */
export const setResolverForTests = (next?: Resolver): void => {
  resolver = next ?? systemResolver;
};

const v4Private = (a: number, b: number): boolean =>
  a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || a >= 224;

/** Endereço que não é da internet pública: loopback, rede local, link-local/metadata, CGNAT, multicast e reservados. */
export const isPublicIp = (ip: string): boolean => {
  const kind = isIP(ip);
  if (kind === 4) {
    const [a = 0, b = 0] = ip.split('.').map(Number);
    return !v4Private(a, b);
  }
  if (kind !== 6) return false;
  const lower = ip.toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(lower);
  if (mapped?.[1]) return isPublicIp(mapped[1]);
  return !(lower === '::' || lower === '::1' || /^f[cd]/.test(lower) || /^fe[89ab]/.test(lower) || lower.startsWith('ff') || lower.startsWith('::ffff:'));
};

/**
 * O servidor é quem busca a lista e os segmentos de qualquer host que a lista aponta: esta é a barreira contra SSRF.
 * Só http(s) sem credencial na URL e só host que resolve para IP público (todos os endereços, não só o primeiro).
 */
export const assertPublicUrl = async (raw: string): Promise<URL> => {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new SourceError('link inválido', 400);
  }
  if ((url.protocol !== 'http:' && url.protocol !== 'https:') || url.username || url.password) throw new SourceError('só links http(s) sem usuário e senha na frente do endereço', 400);
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const addresses = isIP(host) ? [host] : await resolver(host).catch(() => []);
  if (addresses.length === 0 || !addresses.every(isPublicIp)) throw new SourceError('o endereço não é público', 400);
  return url;
};
