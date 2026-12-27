export interface IptvEntry {
  name: string;
  url: string;
  logo: string | null;
  group: string | null;
  tvgId: string | null;
  referrer: string | null;
  userAgent: string | null;
}

const ATTR = /([A-Za-z0-9_-]+)="([^"]*)"/g;

/** Atributos `chave="valor"` da linha `#EXTINF`; chaves em minúsculas. */
const attributesOf = (line: string): Map<string, string> => {
  const attrs = new Map<string, string>();
  for (const m of line.matchAll(ATTR)) attrs.set((m[1] ?? '').toLowerCase(), (m[2] ?? '').trim());
  return attrs;
};

const isHttp = (value: string): boolean => /^https?:\/\//i.test(value);

/**
 * Lista M3U/M3U8 de IPTV (`#EXTINF` + URL). Tolerante: BOM, CRLF, linhas de opção (`#EXTVLCOPT`) e entradas sem nome
 * ou sem URL http(s) são ignoradas, nunca derrubam a lista. `limit` corta a leitura (lista pública passa de 10 mil).
 */
export const parseM3u = (text: string, limit: number): IptvEntry[] => {
  const out: IptvEntry[] = [];
  let pending: { name: string; attrs: Map<string, string> } | null = null;
  const opts = new Map<string, string>();
  for (const raw of text.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = raw.trim();
    if (line === '') continue;
    if (line.startsWith('#EXTVLCOPT:')) {
      const eq = line.indexOf('=');
      if (eq > 0) opts.set(line.slice('#EXTVLCOPT:'.length, eq).toLowerCase(), line.slice(eq + 1).trim());
      continue;
    }
    if (line.startsWith('#EXTINF')) {
      opts.clear();
      const comma = line.lastIndexOf(',');
      const attrs = attributesOf(comma === -1 ? line : line.slice(0, comma));
      const title = comma === -1 ? '' : line.slice(comma + 1).trim();
      pending = { name: title || attrs.get('tvg-name') || '', attrs };
      continue;
    }
    if (line.startsWith('#')) continue;
    if (pending && isHttp(line) && pending.name) {
      const group = pending.attrs.get('group-title')?.trim();
      const logo = pending.attrs.get('tvg-logo');
      out.push({
        name: pending.name.slice(0, 200),
        url: line,
        logo: logo && isHttp(logo) ? logo : null,
        group: group ? group.slice(0, 120) : null,
        tvgId: pending.attrs.get('tvg-id') || null,
        referrer: pending.attrs.get('http-referrer') || opts.get('http-referrer') || null,
        userAgent: pending.attrs.get('http-user-agent') || opts.get('http-user-agent') || null,
      });
      if (out.length >= limit) break;
    }
    pending = null;
  }
  return out;
};

/** Texto parece uma lista M3U (começa com `#EXTM3U`); a checagem do que o usuário colou. */
export const looksLikeM3u = (text: string): boolean => text.replace(/^\uFEFF/, '').trimStart().startsWith('#EXTM3U');
