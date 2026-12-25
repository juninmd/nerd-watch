/**
 * Perfil de quem está assistindo neste aparelho. Lógica pura (sem DOM): `main.ts` liga no `fetch` e no armazenamento.
 *
 * - O id escolhido fica no `localStorage` (`nw.profile`) e vai em toda chamada `/api` no cabeçalho `X-NW-Profile`.
 * - O perfil principal (`default`) não manda cabeçalho: app antigo, calendário assinado e webhook caem nele.
 * - Trocar de perfil recarrega a página: cache de posição, listas abertas e player começam limpos para a outra pessoa.
 */

export const DEFAULT_PROFILE = 'default';
export const PROFILE_KEY = 'nw.profile';
/** Na sessão do navegador: a pessoa já respondeu "Quem está assistindo?" e a pergunta não volta a cada recarga. */
export const PROFILE_PICKED_KEY = 'nw.profile.picked';
export const PROFILE_HEADER = 'X-NW-Profile';
/** O servidor responde 409 com este código quando o perfil guardado foi apagado em outro aparelho. */
export const PROFILE_GONE = 'profile_gone';
const ID_RE = /^[a-z0-9-]{1,40}$/;

export interface Profile {
  id: string;
  name: string;
  main: boolean;
  /** Perfil infantil: a busca mostra só títulos de família e infantis. */
  kids?: boolean;
}

type ReadStorage = Pick<Storage, 'getItem'>;
type WriteStorage = Pick<Storage, 'setItem' | 'removeItem'>;

/** Id guardado, ou o principal se não há nada, se o valor é estranho ou se o armazenamento está bloqueado. */
export const readProfile = (storage: ReadStorage): string => {
  try {
    const id = storage.getItem(PROFILE_KEY);
    return id && ID_RE.test(id) ? id : DEFAULT_PROFILE;
  } catch {
    return DEFAULT_PROFILE;
  }
};

export const writeProfile = (storage: WriteStorage, id: string): void => {
  try {
    if (id === DEFAULT_PROFILE) storage.removeItem(PROFILE_KEY);
    else storage.setItem(PROFILE_KEY, id);
  } catch {
    // armazenamento bloqueado: não há onde guardar a escolha, e o app segue no perfil principal
  }
};

/** Chave do armazenamento local para o perfil. O principal mantém a chave de sempre: nada guardado antes se perde. */
export const scopedKey = (key: string, profile: string): string =>
  profile === DEFAULT_PROFILE ? key : `${key}@${profile}`;

export interface StorageLike {
  getItem: (k: string) => string | null;
  setItem: (k: string, v: string) => void;
}

/** Mesma interface, com as chaves separadas por perfil (posições de "continuar assistindo" e a fila de envio). */
export const scopedStorage = (storage: StorageLike, profile: string): StorageLike => ({
  getItem: (k) => storage.getItem(scopedKey(k, profile)),
  setItem: (k, v) => storage.setItem(scopedKey(k, profile), v),
});

/** Pergunta "Quem está assistindo?" só quando há mais de uma pessoa e ninguém escolheu nesta sessão. */
export const needsPicker = (profiles: readonly Profile[], picked: boolean): boolean => profiles.length > 1 && !picked;

/** O perfil atual, se ainda existe; senão o principal (apagado em outro aparelho). */
export const activeProfile = (profiles: readonly Profile[], id: string): Profile | undefined =>
  profiles.find((p) => p.id === id) ?? profiles.find((p) => p.main);

export type FetchLike = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

const isApi = (input: RequestInfo | URL, base: string): boolean => {
  const raw = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  try {
    const url = new URL(raw, base);
    return url.origin === new URL(base).origin && url.pathname.startsWith('/api/');
  } catch {
    return false;
  }
};

/**
 * Põe `X-NW-Profile` nas chamadas `/api` do mesmo endereço (nunca em outro site). Se o servidor disser que o perfil
 * não existe mais, `onGone` volta o aparelho para o principal: nada é gravado no perfil errado.
 */
export const withProfileHeader = (
  fetchFn: FetchLike,
  base: string,
  getProfile: () => string,
  onGone: () => void,
): FetchLike => {
  return async (input, init) => {
    const profile = getProfile();
    if (profile === DEFAULT_PROFILE || !isApi(input, base)) return fetchFn(input, init);
    let res: Response;
    if (input instanceof Request) {
      const request = new Request(input, init);
      request.headers.set(PROFILE_HEADER, profile);
      res = await fetchFn(request);
    } else {
      const headers = new Headers(init?.headers);
      headers.set(PROFILE_HEADER, profile);
      res = await fetchFn(input, { ...init, headers });
    }
    if (res.status === 409) {
      const body = (await res
        .clone()
        .json()
        .catch(() => null)) as { code?: unknown } | null;
      if (body?.code === PROFILE_GONE) onGone();
    }
    return res;
  };
};
