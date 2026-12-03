import { Artwork, Stack, Text } from '@juninmd/sonido';
import { useLayoutEffect, useRef } from 'react';
import { episodeCode, type EpisodeView } from '../catalog/episode-browser-model.ts';
import { isEpisodeWatched } from '../library/episode-progress.ts';
import { playPath } from './episode-play-model.ts';
import { NEXT_ITEM, ARTWORK_WIDE } from './watch-queue.tsx';
import type { PlayContext } from './play-context.ts';

interface EpisodeQueueProps {
  ctx: PlayContext;
  list: EpisodeView[];
  current: EpisodeView;
  marker: PlayContext['marker'];
  hidden: boolean;
}

/** Fila da temporada na lateral do player do episódio: o atual em destaque e os vistos esmaecidos. */
export function EpisodeQueue({ ctx, list, current, marker, hidden }: EpisodeQueueProps) {
  const panel = useRef<HTMLDivElement>(null);
  // Rola só a lista (não a página): no celular a lista fica abaixo do vídeo e o player precisa continuar à vista.
  useLayoutEffect(() => {
    const now = panel.current?.querySelector<HTMLElement>('[aria-current="true"]');
    if (panel.current && now) panel.current.scrollTop = now.offsetTop - 8;
  }, []);
  return (
    <div
      ref={panel}
      id="play-tabs-panel-q"
      role="tabpanel"
      aria-labelledby="play-tabs-q"
      className="min-h-0 overflow-auto max-[1260px]:max-h-[35rem]"
      hidden={hidden}
    >
      {list.map((ep) => {
        const now = ep.season === current.season && ep.number === current.number;
        const seen = isEpisodeWatched(marker, ep.season, ep.number);
        const status = now ? 'Episódio atual' : seen ? 'Visto' : ep.runtime ? `${ep.runtime} min` : '';
        return (
          <a
            key={`${ep.season}x${ep.number}`}
            className={`${NEXT_ITEM} ${ARTWORK_WIDE} aria-[current=true]:shadow-[inset_3px_0_0_var(--sn-color-accent)]${seen && !now ? ' is-seen' : ''}`}
            href={`#${playPath(ctx.source, ctx.id, ep.season, ep.number)}`}
            aria-current={now ? 'true' : undefined}
          >
            <Artwork ratio="wide" src={ep.stillUrl ?? undefined} title={ep.name} decorative />
            <Stack as="span" gap="xs">
              <Text as="span" size="sm" tone="faint" numeric>
                {episodeCode(ep)}
              </Text>
              <Text as="span" weight="strong" size="sm">
                {ep.name}
              </Text>
              <Text as="span" size="sm" tone="faint">
                {status}
              </Text>
            </Stack>
          </a>
        );
      })}
    </div>
  );
}
