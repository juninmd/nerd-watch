import { useEffect, useState, useSyncExternalStore } from 'react';
import { getTmdbTitle } from '../api/catalog.ts';
import { storage } from '../player/playback-service.ts';
import { canPreview, PREVIEW_DWELL_MS, previewSrc, type TrailerRef } from './trailer-preview.ts';

const PREF_KEY = 'nw.home.preview';
const listeners = new Set<() => void>();
const keys = new Map<string, string | null>();

export const getPreviewPref = (): boolean => storage.getItem(PREF_KEY) !== '0';
export const setPreviewPref = (on: boolean): void => {
  storage.setItem(PREF_KEY, on ? '1' : '0');
  for (const fn of listeners) fn();
};
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

const envNow = (enabled: boolean) => {
  const c = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return {
    enabled,
    visible: document.visibilityState === 'visible',
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    saveData: Boolean(c?.saveData),
    effectiveType: c?.effectiveType,
  };
};

/** URL do embed da prévia do título em cena, ou null. Só busca depois de `PREVIEW_DWELL_MS` e se o ambiente deixar. */
export function useTrailerPreview(ref: TrailerRef | null): { src: string | null; enabled: boolean } {
  const enabled = useSyncExternalStore(subscribe, getPreviewPref);
  const [src, setSrc] = useState<string | null>(null);
  const cacheKey = ref ? `${ref.mediaType}:${ref.id}` : null;
  useEffect(() => {
    setSrc(null);
    if (!ref || !cacheKey || !canPreview(envNow(enabled))) return;
    let alive = true;
    const timer = setTimeout(() => {
      const known = keys.get(cacheKey);
      if (known !== undefined) return void setSrc(previewSrc(known));
      getTmdbTitle(ref.mediaType, ref.id)
        .then((d) => {
          keys.set(cacheKey, d.trailerKey);
          if (alive && canPreview(envNow(enabled))) setSrc(previewSrc(d.trailerKey));
        })
        .catch(() => undefined);
    }, PREVIEW_DWELL_MS);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [ref, cacheKey, enabled]);
  return { src, enabled };
}
