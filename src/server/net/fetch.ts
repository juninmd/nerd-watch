/**
 * Timeout só até os cabeçalhos: um vídeo grande leva minutos para terminar de transmitir e não pode ser cortado
 * no meio. Depois que a resposta chega o temporizador é desarmado.
 *
 * Redirect é `manual` por padrão: quem segue um salto revalida o destino (SSRF) e não leva credencial para outro
 * host sem querer. Quem precisa de outro comportamento passa `init.redirect` explícito.
 */
export const fetchHeaders = async <U extends string | URL>(
  doFetch: (input: U, init?: RequestInit) => Promise<Response>,
  url: U,
  init: RequestInit,
  ms: number,
): Promise<Response> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    return await doFetch(url, { redirect: 'manual', ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
};
