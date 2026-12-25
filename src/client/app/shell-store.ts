/**
 * Estado da casca (rota, tela, perfis) num store mínimo, sem DOM nem React: `main.ts` escreve,
 * `shell.tsx` lê com `useSyncExternalStore`. Testável direto (tests/client/shell-store.test.ts).
 */
import type { ReactNode } from 'react';
import type { Profile } from './profile.ts';

export interface ShellState {
  activePath: string;
  showLogout: boolean;
  /** Perfis da casa (vazio até a primeira leitura) e o de quem está assistindo neste aparelho. */
  profiles: Profile[];
  profileId: string;
  /** Tela atual; `routeKey` muda a cada navegação e remonta a tela, como a troca de hash fazia antes. */
  page: ReactNode;
  routeKey: string;
}

export interface ShellStore {
  get: () => ShellState;
  set: (patch: Partial<ShellState>) => void;
  subscribe: (fn: () => void) => () => void;
}

export const createShellStore = (initial: ShellState): ShellStore => {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => state,
    set: (patch) => {
      const changed = (Object.keys(patch) as (keyof ShellState)[]).some((k) => patch[k] !== state[k]);
      if (!changed) return;
      state = { ...state, ...patch };
      for (const fn of listeners) fn();
    },
    subscribe: (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
};
