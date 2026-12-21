import { Artwork, Button, Card, EmptyState, Grid, Hero, Skeleton, Stack, Text } from '@juninmd/sonido';
import { useEffect, useRef, useState } from 'react';
import { type AddonMetaDto, getAddonMeta } from '../api/stremio.ts';
import { stopIfOnPage } from '../player/player-dock.ts';
import { SubtitlesPanel } from '../player/subtitles.tsx';
import { releaseTorrentPlayers } from '../player/torrent-player.tsx';
import { TrailerFrame } from '../player/trailer-embed.tsx';
import { BackButton } from '../ui/back.tsx';
import { Icon } from '../ui/icon.tsx';
import { AddonEpisodes } from './addon-episodes.tsx';
import { episodeLabel, isSeriesRoot, listEpisodes, parseImdbEpisodeId } from './addon-episode.ts';
import { addonItemPath, addonPath } from './addon-links.ts';
import { StreamsBrowser } from './streams-browser.tsx';
import { useProgressiveStreams } from './use-progressive-streams.ts';

interface ItemProps {
  addonId: string;
  type: string;
  itemId: string;
}

/** Uma linha só com o que o addon mandou: ano · duração · gêneros. */
const metaLine = (meta: AddonMetaDto): string => [meta.year, meta.runtime, meta.genres.join(', ')].filter((x): x is string => Boolean(x)).join(' · ');

const jumpToTrailer = () => {
  const target = document.getElementById('trailer');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  target?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
  target?.focus({ preventScroll: true });
};

function AddonItem({ addonId, type, itemId, meta }: ItemProps & { meta: AddonMetaDto }) {
  const [episodes] = useState(() => listEpisodes(meta));
  /** Episódio aberto agora; começa no próprio item (filme ou raiz da série). */
  const [current, setCurrent] = useState(itemId);
  const [playerHost, setPlayerHost] = useState<HTMLDivElement | null>(null);
  const streamsCard = useRef<HTMLDivElement>(null);

  const ep = episodes.find((v) => v.id === current);
  const label = ep ? `${meta.name} · ${episodeLabel(ep)}` : meta.name;
  const imdb = parseImdbEpisodeId(current);
  const mediaType: 'movie' | 'tv' = type === 'movie' || meta.type === 'movie' ? 'movie' : 'tv';

  const isRootOfSeries = isSeriesRoot(meta, episodes.length, current, itemId);
  // O addon do item entra pelo id original; os outros addons de stream (Torrentio etc.) entram
  // pelo IMDb, então o item aberto no catálogo mostra torrents além dos streams do próprio addon.
  const load = useProgressiveStreams({
    addonId,
    type,
    itemId: current,
    mediaType,
    ...(imdb && !isRootOfSeries ? { imdbId: imdb.imdbId, season: imdb.season, episode: imdb.episode } : {}),
  });
  const noStreams = load.status === 'ready' && load.done && !load.collected.dto.addons.some((g) => g.streams.length > 0);

  const pickEpisode = (id: string) => {
    stopIfOnPage();
    releaseTorrentPlayers();
    setCurrent(id);
    streamsCard.current?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <>
      <Hero
        title={meta.name}
        backdrop={meta.background ?? undefined}
        poster={<Artwork title={meta.name} src={meta.poster ?? undefined} ratio="poster" />}
        meta={
          // Um bloco só: o meta do Hero é flex em linha, e sem o wrapper a sinopse fica ao lado da linha de fatos.
          <div>
            <span>{metaLine(meta)}</span>
            <Text as="p" tone="dim">
              {meta.description || 'Sem sinopse disponível.'}
            </Text>
          </div>
        }
        actions={
          meta.trailerKey ? (
            <Button variant="ghost" onClick={jumpToTrailer}>
              Trailer
            </Button>
          ) : undefined
        }
      />
      <Grid min="min(100%, 360px)" align="start">
        <Stack gap="md">
          <TrailerFrame trailerKey={meta.trailerKey} />
          <div ref={setPlayerHost} />
        </Stack>
        <Stack gap="md">
          {episodes.length > 0 && <AddonEpisodes episodes={episodes} current={current} onPick={pickEpisode} />}
          <Card>
            <h3>Legendas</h3>
            <SubtitlesPanel query={meta.name} {...(imdb ? { imdbId: imdb.imdbId, season: imdb.season, episode: imdb.episode } : {})} />
          </Card>
        </Stack>
      </Grid>
        <div ref={streamsCard} className="mt-6">
          <Card>
            <h3>{ep ? `Streams: ${episodeLabel(ep)}` : 'Streams'}</h3>
            {isRootOfSeries && noStreams ? (
              <Text as="p" tone="dim">Escolha um episódio abaixo para carregar os streams.</Text>
            ) : (
              <StreamsBrowser
                load={load}
                none={<Text as="p" tone="dim">Nenhum stream para este título.</Text>}
                title={label}
                posterUrl={meta.poster}
                route={addonItemPath(addonId, type, itemId)}
                playerHost={playerHost}
                captions={{
                  query: meta.name,
                  ...(imdb ? { imdbId: imdb.imdbId } : {}),
                  mediaType,
                  season: imdb?.season ?? null,
                  episode: imdb?.episode ?? null,
                }}
              />
            )}
          </Card>
        </div>
    </>
  );
}

export function AddonItemPage({ addonId, type, itemId }: ItemProps) {
  const [meta, setMeta] = useState<AddonMetaDto | 'loading' | 'error'>('loading');
  useEffect(() => {
    let alive = true;
    getAddonMeta(addonId, type, itemId)
      .then((m) => {
        if (alive) setMeta(m);
      })
      .catch(() => {
        if (alive) setMeta('error');
      });
    return () => {
      alive = false;
    };
  }, [addonId, type, itemId]);

  return (
    <Stack gap="lg">
      <BackButton fallback={addonPath(addonId)} />
      {meta === 'loading' ? (
        <Skeleton label="Carregando item…" rows={5} media />
      ) : meta === 'error' ? (
        <div role="alert">
          <EmptyState icon={<Icon name="alert" />} titleAs="h1" title="Não foi possível carregar este item do addon" />
        </div>
      ) : (
        <AddonItem addonId={addonId} type={type} itemId={itemId} meta={meta} />
      )}
    </Stack>
  );
}
