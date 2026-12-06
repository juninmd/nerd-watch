import { useEffect, useState } from 'react';
import type { LibraryItemDto } from '../api/index.ts';
import { playPath } from '../player/episode-play-model.ts';
import { continueWatching } from '../player/playback-positions.ts';
import { PLAYBACK_CHANGED_EVENT } from '../player/playback-sync.ts';
import type { EpisodeRef } from './home-hero.ts';

interface Resume {
  meta: { route?: string };
  position: { duration?: number | null };
  resumeAt: number;
}

/** Rota do episódio que o cartão anuncia: o próximo da fila ou, sem fila, o último em que parou (a barra tem de bater com o rótulo). */
export const resumeRoutes = (item: LibraryItemDto, next?: EpisodeRef): string[] => {
  const { source, sourceId } = item.title;
  if ((source !== 'tmdb' && source !== 'tvmaze') || !/^[1-9]\d{0,9}$/.test(sourceId)) return [];
  const ref = next ?? (item.currentSeason && item.currentEpisode ? { season: item.currentSeason, episode: item.currentEpisode } : null);
  return ref ? [playPath(source, sourceId, ref.season, ref.episode)] : [];
};

/** Fração 0–1 já vista do episódio salvo para o título; sem posição ou sem duração conhecida, nada (barra falsa é pior que nenhuma). */
export const watchingFraction = (entries: readonly Resume[], routes: readonly string[]): number | undefined => {
  for (const route of routes) {
    const hit = entries.find((e) => e.meta.route === route);
    const total = hit?.position.duration;
    if (hit && total && total > 0) return Math.max(0, Math.min(1, hit.resumeAt / total));
  }
  return undefined;
};

/** Posições salvas neste navegador, relidas quando a sincronização muda alguma. */
export function useResumeEntries(limit = 100) {
  const [entries, setEntries] = useState(() => continueWatching(limit));
  useEffect(() => {
    const reload = () => setEntries(continueWatching(limit));
    window.addEventListener(PLAYBACK_CHANGED_EVENT, reload);
    return () => window.removeEventListener(PLAYBACK_CHANGED_EVENT, reload);
  }, [limit]);
  return entries;
}
