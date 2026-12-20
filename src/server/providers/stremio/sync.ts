import type { Database } from 'bun:sqlite';
import { getDb } from '../../db/database.ts';
import { listAddons, saveAddon } from '../../repo/stremio-addons.ts';
import { invalidateAddonCache } from './cache.ts';
import { fetchManifestFrom } from './protocol.ts';
import { invalidateAddonStatus } from './status.ts';

const HOUR_MS = 3_600_000;

const hostOf = (url: string): string => {
  try {
    return new URL(url).host;
  } catch {
    return 'link inválido';
  }
};

/**
 * Rebusca o manifest de cada addon instalado e guarda se mudou (catálogos, recursos, versão). Falha de um
 * addon mantém o manifest antigo e só registra o host (o caminho do link pode ter token).
 */
export const refreshInstalledAddons = async (db: Database, log: (line: string) => void = () => undefined): Promise<number> => {
  let updated = 0;
  for (const addon of listAddons(db)) {
    try {
      const fresh = await fetchManifestFrom(addon.manifestUrl);
      if (JSON.stringify(fresh) === JSON.stringify(addon.manifest)) continue;
      saveAddon(db, { manifestUrl: addon.manifestUrl, baseUrl: addon.baseUrl, manifest: fresh });
      invalidateAddonCache(addon.baseUrl);
      invalidateAddonStatus(addon.id);
      updated++;
    } catch (err) {
      log(`[addons] não atualizei o addon de ${hostOf(addon.manifestUrl)} (${err instanceof Error ? err.name : 'erro'})`);
    }
  }
  return updated;
};

export interface AddonSyncOptions {
  /** `0` não agenda nada. */
  refreshHours: number;
  log: (line: string) => void;
}

export interface AddonSync {
  stop(): void;
}

/** Roda no boot (depois da semeadura) e a cada `refreshHours`; um ciclo não sobrepõe o anterior e erro só é logado. */
export const startAddonSync = (options: AddonSyncOptions): AddonSync => {
  if (options.refreshHours <= 0) return { stop: () => undefined };
  let running = false;
  let stopped = false;
  const cycle = (): void => {
    if (running || stopped) return;
    running = true;
    void (async () => {
      const db = await getDb();
      const updated = await refreshInstalledAddons(db, options.log);
      if (updated > 0) options.log(`[addons] ${updated} manifest(s) atualizado(s)`);
    })()
      .catch((err: unknown) => options.log(`[addons] ciclo interrompido: ${err instanceof Error ? err.name : 'erro'}`))
      .finally(() => {
        running = false;
      });
  };
  const first = setTimeout(cycle, 15_000);
  const timer = setInterval(cycle, options.refreshHours * HOUR_MS);
  first.unref?.();
  timer.unref?.();
  return {
    stop(): void {
      stopped = true;
      clearTimeout(first);
      clearInterval(timer);
    },
  };
};
