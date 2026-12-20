import { pushToast } from '../ui/toast-bridge.tsx';
import { parseSeasonPref, type Season, SEASON_KEY, SEASON_SEEN_KEY, seasonFor, seenToken } from './season.ts';

export const seasonEnabled = (): boolean => {
  try {
    return parseSeasonPref(localStorage.getItem(SEASON_KEY));
  } catch {
    return true;
  }
};

export const setSeasonEnabled = (on: boolean): void => {
  try {
    localStorage.setItem(SEASON_KEY, on ? 'on' : 'off');
  } catch {
    /* modo privado: vale só nesta sessão */
  }
  applySeason();
  for (const l of listeners) l();
};

const listeners = new Set<() => void>();
export const onSeasonChange = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

export const currentSeason = (): Season | null => (seasonEnabled() ? seasonFor(new Date()) : null);

/** Marca `data-season` no <html> (o CSS faz o resto) e avisa uma vez por data. */
export const applySeason = (): Season | null => {
  const season = currentSeason();
  const root = document.documentElement;
  if (!season) {
    delete root.dataset.season;
    root.style.removeProperty('--nw-season-tint');
    return null;
  }
  root.dataset.season = season.id;
  root.style.setProperty('--nw-season-tint', season.tint);
  return season;
};

export const greetOnce = (season: Season): void => {
  const token = seenToken(season, new Date());
  try {
    if (localStorage.getItem(SEASON_SEEN_KEY) === token) return;
    localStorage.setItem(SEASON_SEEN_KEY, token);
  } catch {
    /* sem storage: avisa a cada abertura */
  }
  pushToast({ title: `${season.emoji} ${season.label}`, description: season.greeting });
};

export const installSeason = (): void => {
  const season = applySeason();
  if (season) greetOnce(season);
};
