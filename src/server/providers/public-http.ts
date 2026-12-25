import { readBodyCapped } from '../net/capped.ts';

export type FetchFn = (input: string, init?: RequestInit) => Promise<Response>;

const realFetch: FetchFn = (input, init) => fetch(input, init);

/** Permite trocar o `fetch` nos testes; nunca usado em produção. */
export const makeFetch = (override?: FetchFn): { get(): FetchFn; set(next?: FetchFn): void } => {
  let current: FetchFn = override ?? realFetch;
  return {
    get: () => current,
    set: (next) => {
      current = next ?? realFetch;
    },
  };
};

/** Mídia de vídeo: o tempo limite vale só até os cabeçalhos (ver `net/fetch.ts`); redirect manual por padrão. */
export { fetchHeaders } from '../net/fetch.ts';

export interface CappedResponse {
  status: number;
  headers: Headers;
  /** Null quando o corpo passa do limite (o corpo é descartado, nunca guardado pela metade). */
  bytes: Uint8Array | null;
}

/** Lê uma resposta pequena (JSON, HTML, XML, miniatura) com teto de bytes e tempo limite que cobre o corpo inteiro. */
export const fetchCapped = async (fetchFn: FetchFn, url: string, init: RequestInit, timeoutMs: number, maxBytes: number): Promise<CappedResponse> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchFn(url, { ...init, redirect: 'manual', signal: controller.signal });
    // Respostas fora de 2xx (redirects e erros) não têm corpo útil para os chamadores: cancela cedo sem baixar.
    if (res.status < 200 || res.status >= 300) {
      await res.body?.cancel().catch(() => undefined);
      return { status: res.status, headers: res.headers, bytes: new Uint8Array() };
    }
    return { status: res.status, headers: res.headers, bytes: await readBodyCapped(res, maxBytes) };
  } finally {
    clearTimeout(timer);
  }
};
