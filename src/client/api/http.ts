/** Base de toda chamada `/api`: resposta OK vira JSON tipado; erro vira `Error` com a mensagem fixa do servidor. */
export const json = async <T>(res: Response): Promise<T> => {
  if (!res.ok) {
    const body = (await res.json().catch(() => null)) as { error?: unknown } | null;
    const message =
      (typeof body?.error === 'string' && body.error.trim()) ||
      res.statusText.trim() ||
      `erro ${res.status}`;
    throw new Error(message);
  }
  return res.json() as Promise<T>;
};

/** GET tipado com cancelamento: o `signal` aborta a requisição quando a tela sai ou pede nova tentativa. */
export const getJson = <T>(path: string, signal?: AbortSignal): Promise<T> =>
  fetch(path, signal ? { signal } : undefined).then((r) => json<T>(r));

/** Abortar não é falha: quem cancelou já saiu da tela ou pediu outra tentativa, então o erro fica silencioso. */
export const isAbortError = (err: unknown): boolean =>
  typeof err === 'object' && err !== null && (err as { name?: unknown }).name === 'AbortError';
