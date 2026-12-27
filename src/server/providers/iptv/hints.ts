/** Cabeçalhos que alguns canais exigem (os apps de IPTV mandam o mesmo): `Referer` e `User-Agent`. */
export interface StreamHints {
  referrer?: string;
  userAgent?: string;
}

const hasControl = (value: string): boolean => [...value].some((ch) => ch.charCodeAt(0) < 0x20 || ch.charCodeAt(0) === 0x7f);

/** Valor vindo de lista de terceiros vira cabeçalho HTTP: sem quebra de linha ou controle, tamanho limitado, `Referer` só http(s). */
export const cleanHints = (hints: StreamHints | null | undefined): StreamHints => {
  const out: StreamHints = {};
  const ref = hints?.referrer?.trim();
  const ua = hints?.userAgent?.trim();
  if (ref && ref.length <= 500 && !hasControl(ref) && /^https?:\/\//i.test(ref)) out.referrer = ref;
  if (ua && ua.length <= 200 && !hasControl(ua)) out.userAgent = ua;
  return out;
};

/** Os dois ficam no fragmento do endereço guardado (`#nw-r=…&nw-a=…`): o fragmento nunca vai na requisição, então não vaza pelo caminho. */
export const withHints = (url: string, hints: StreamHints): string => {
  const clean = cleanHints(hints);
  const params = new URLSearchParams();
  if (clean.referrer) params.set('nw-r', clean.referrer);
  if (clean.userAgent) params.set('nw-a', clean.userAgent);
  const fragment = params.toString();
  return fragment ? `${url.split('#')[0]}#${fragment}` : url;
};

export const splitHints = (ref: string): { url: string; hints: StreamHints } => {
  const at = ref.indexOf('#');
  if (at === -1) return { url: ref, hints: {} };
  const params = new URLSearchParams(ref.slice(at + 1));
  return { url: ref.slice(0, at), hints: cleanHints({ referrer: params.get('nw-r') ?? undefined, userAgent: params.get('nw-a') ?? undefined }) };
};

export const headersOf = (hints: StreamHints): Record<string, string> => ({
  ...(hints.referrer ? { Referer: hints.referrer } : {}),
  ...(hints.userAgent ? { 'User-Agent': hints.userAgent } : {}),
});
