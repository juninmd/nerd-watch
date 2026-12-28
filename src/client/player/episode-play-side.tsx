import { Tabs, Text } from '@juninmd/sonido';
import { useState } from 'react';
import type { AddonStreamGroup, AddonStreamItem } from '../addons/stream-lookup.ts';
import { StreamsPanel } from '../addons/title-streams-panel.tsx';
import type { TitleStreamsDto } from '../api/stremio.ts';
import { episodeCode, type EpisodeView } from '../catalog/episode-browser-model.ts';
import { playPath, type StreamPick } from './episode-play-model.ts';
import { EpisodeQueue } from './episode-play-queue.tsx';
import { NO_ADDON } from './use-episode-streams.ts';
import type { PlayContext } from './play-context.ts';

export type Streams =
  | { kind: 'loading' }
  | { kind: 'none'; message: string; alert?: boolean }
  | { kind: 'ready'; dto: TitleStreamsDto; pick: StreamPick | null };

export interface EpisodePlaySideProps {
  ctx: PlayContext;
  list: EpisodeView[];
  ep: EpisodeView;
  marker: PlayContext['marker'];
  streams: Streams;
  hd: string | null;
  /** Palco do player do episódio: o painel de fontes toca lá (portal), não dentro da lateral. */
  host: HTMLElement | null;
  onPick(group: AddonStreamGroup, stream: AddonStreamItem): boolean;
}

/** Lateral do player do episódio: abas com a fila da temporada e as fontes dos addons ("Onde assistir"). */
export function EpisodePlaySide({ ctx, list, ep, marker, streams, hd, host, onPick }: EpisodePlaySideProps) {
  const [tab, setTab] = useState<'q' | 's'>('q');
  const query = ctx.query(ep);
  const pick = streams.kind === 'ready' ? streams.pick : null;
  return (
    <aside
      className="watch-next sticky top-[var(--sn-space-4)] max-h-[calc(100vh_-_2rem)] max-[1260px]:static max-[1260px]:max-h-none"
      aria-label="Episódios e fontes"
    >
      <Tabs
        label="Painel lateral"
        variant="pill"
        idPrefix="play-tabs"
        hasPanels
        value={tab}
        onChange={setTab}
        items={[
          { key: 'q', label: ep.season === 0 ? 'Especiais' : `Episódios · T${ep.season}` },
          { key: 's', label: 'Onde assistir' },
        ]}
      />
      <EpisodeQueue ctx={ctx} list={list} current={ep} marker={marker} hidden={tab !== 'q'} />
      <div
        id="play-tabs-panel-s"
        role="tabpanel"
        aria-labelledby="play-tabs-s"
        className="min-h-0 overflow-auto max-[1260px]:max-h-[35rem]"
        hidden={tab !== 's'}
      >
        {streams.kind === 'loading' && <Text as="p" tone="dim">Procurando fontes…</Text>}
        {streams.kind === 'none' &&
          (streams.message === NO_ADDON ? (
            <Text as="p" tone="dim">
              Instale um addon de streams em <a href="#/addons">Addons</a> para assistir aqui.
            </Text>
          ) : (
            <Text as="p" tone="dim" role={streams.alert ? 'alert' : undefined}>
              {streams.message}
            </Text>
          ))}
        {streams.kind === 'ready' && !('unavailable' in query) && (
          <StreamsPanel
            dto={streams.dto}
            title={`${ctx.seriesTitle} · ${episodeCode(ep)}`}
            posterUrl={hd}
            route={playPath(ctx.source, ctx.id, ep.season, ep.number)}
            captions={{
              query: ep.name,
              ...(query.tmdbId ? { tmdbId: query.tmdbId } : {}),
              ...(query.imdbId ? { imdbId: query.imdbId } : {}),
              mediaType: query.mediaType,
              season: ep.season,
              episode: ep.number,
            }}
            playerHost={host}
            onPick={onPick}
            autoPlay={pick}
            resetKey={`${ctx.source}:${ctx.id}:${ep.season}:${ep.number}`}
          />
        )}
      </div>
    </aside>
  );
}
