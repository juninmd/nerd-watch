import { json } from './http.ts';

export type LogoSource = 'imdb' | 'tmdb' | 'tvmaze';

/** Endereço do logo do título (Cinemeta, resolvido no servidor); `null` quando não há. */
export const getTitleLogo = (source: LogoSource, id: string, mediaType: 'movie' | 'tv'): Promise<string | null> =>
  fetch(`/api/title-logo?${new URLSearchParams({ source, id, mediaType })}`)
    .then((r) => json<{ logoUrl: string | null }>(r))
    .then((d) => d.logoUrl);
