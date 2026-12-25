import { createPlaybackApi } from '../api/playback.ts';
import { announceLinkedProgress } from './linked-progress.ts';
import { createPlaybackSync, PLAYBACK_CHANGED_EVENT } from './playback-sync.ts';
import { readProfile, scopedStorage } from '../app/profile.ts';

/** Armazenamento tolerante: navegador com cookies/dados bloqueados não pode quebrar o player. */
export const storage = {
  getItem: (k: string): string | null => {
    try {
      return localStorage.getItem(k);
    } catch {
      return null;
    }
  },
  setItem: (k: string, v: string): void => {
    try {
      localStorage.setItem(k, v);
    } catch {
      // armazenamento bloqueado
    }
  },
};

/**
 * Cache local + sincronização com o servidor (ver playback-sync.ts). Única instância do app.
 * As posições e a fila de envio ficam separadas por perfil: trocar de perfil recarrega a página e cria outra.
 */
export const playbackSync = createPlaybackSync({
  storage: scopedStorage(storage, readProfile(storage)),
  api: createPlaybackApi(),
  onRemoteChange: () => window.dispatchEvent(new Event(PLAYBACK_CHANGED_EVENT)),
  onLinkedProgress: announceLinkedProgress,
});
