import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * Perfil da requisição em andamento. Cada pessoa da casa tem a própria lista, histórico e "continuar assistindo";
 * o catálogo, as fontes e as listas compartilhadas são da casa toda.
 *
 * O perfil chega no cabeçalho `X-NW-Profile` (o cliente põe em toda chamada `/api`). Fora de uma requisição
 * (trabalho de fundo, webhook de Plex/Jellyfin, calendário assinado por app externo) vale o perfil principal.
 */

export const DEFAULT_PROFILE = 'default';
export const PROFILE_HEADER = 'x-nw-profile';
export const PROFILE_ID_RE = /^[a-z0-9-]{1,40}$/;

const store = new AsyncLocalStorage<string>();

/** Perfil de quem fez a requisição; o principal fora de requisição. */
export const currentProfile = (): string => store.getStore() ?? DEFAULT_PROFILE;

/** Roda `fn` como o perfil `id` (middleware e testes). */
export const withProfile = <T>(id: string, fn: () => T): T => store.run(id, fn);
