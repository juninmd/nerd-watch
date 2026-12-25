import { useEffect } from 'react';
import { getSkipTimes, type SkipTimesQuery } from '../api/skip-times.ts';
import type { EpisodeView } from '../catalog/episode-browser-model.ts';
import type { PlayContext } from './play-context.ts';
import { setSkipSegments } from './skip-segments.ts';

/** Consulta de trechos de um episódio; `null` sem id para buscar. A pré-carga do próximo usa a mesma. */
export const skipTimesQuery = (ctx: Pick<PlayContext, 'query' | 'seriesTitle'>, ep: EpisodeView): SkipTimesQuery | null => {
  const q = ctx.query(ep);
  if ('unavailable' in q) return null;
  return {
    imdbId: q.imdbId ?? undefined,
    tmdbId: q.tmdbId,
    mediaType: 'tv',
    season: ep.season,
    episode: ep.number,
    title: ctx.seriesTitle,
    duration: ep.runtime ? ep.runtime * 60 : undefined,
  };
};

/** Abertura/créditos do episódio para a barra do player (IntroDB, AniSkip); sair da tela limpa. */
export const useSkipTimes = (ctx: PlayContext, ep: EpisodeView): void => {
  useEffect(() => {
    let alive = true;
    const q = skipTimesQuery(ctx, ep);
    if (q)
      getSkipTimes(q)
        .then((list) => alive && setSkipSegments(list))
        .catch(() => undefined);
    return () => {
      alive = false;
      setSkipSegments([]);
    };
  }, [ctx, ep]);
};
