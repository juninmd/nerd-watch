import { Button, EmptyState, Text } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { type AddonMetaDto, getAddonMeta } from '../api/stremio.ts';
import { TitleSkeleton } from '../catalog/title-error.tsx';
import { PlayerSlot, TitleScreen, useTitleTab } from '../catalog/title-screen.tsx';
import { TrailerButton } from '../catalog/trailer-button.tsx';
import { useTitleLogo } from '../catalog/use-title-logo.ts';
import { stopIfOnPage } from '../player/player-dock.ts';
import { SubtitlesPanel } from '../player/subtitles.tsx';
import { releaseTorrentPlayers } from '../player/torrent-player.tsx';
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

function AddonItem({ addonId, type, itemId, meta }: ItemProps & { meta: AddonMetaDto }) {
  const [episodes] = useState(() => listEpisodes(meta));
  /** Episódio aberto agora; começa no próprio item (filme ou raiz da série). */
  const [current, setCurrent] = useState(itemId);
  const [playerHost, setPlayerHost] = useState<HTMLDivElement | null>(null);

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

  const rootImdb = parseImdbEpisodeId(itemId)?.imdbId;
  const logo = useTitleLogo(rootImdb ? { source: 'imdb', id: rootImdb, mediaType } : null);
  const { tab, onTab, jump } = useTitleTab();
  const pickEpisode = (id: string) => {
    stopIfOnPage();
    releaseTorrentPlayers();
    setCurrent(id);
    jump('streams');
  };

  return (
    <TitleScreen
      title={meta.name}
      logo={logo}
      backTo={addonPath(addonId)}
      backdropUrl={meta.background}
      posterUrl={meta.poster}
      facts={[meta.year, meta.runtime, meta.genres.join(', ')]}
      synopsis={meta.description ?? ''}
      actions={
        <>
          <Button variant="primary" size="lg" iconStart={<Icon name="play" size="sm" />} onClick={() => jump(isRootOfSeries ? 'episodes' : 'streams')}>
            {isRootOfSeries ? 'Escolher episódio' : 'Ver fontes'}
          </Button>
          <TrailerButton trailerKey={meta.trailerKey} title={meta.name} />
        </>
      }
      stage={<PlayerSlot hostRef={setPlayerHost} />}
      tab={tab}
      onTab={onTab}
      tabs={[
        episodes.length > 0 && {
          key: 'episodes',
          label: 'Episódios',
          content: <AddonEpisodes episodes={episodes} current={current} onPick={pickEpisode} />,
        },
        {
          key: 'streams',
          label: 'Fontes',
          eager: true,
          content: (
            <section aria-label={ep ? `Fontes de ${episodeLabel(ep)}` : 'Fontes'}>
              {ep && <h2 className="block-title">{episodeLabel(ep)}</h2>}
              {isRootOfSeries && noStreams ? (
                <Text as="p" tone="dim">Escolha um episódio para carregar as fontes.</Text>
              ) : (
                <StreamsBrowser
                  load={load}
                  none={<Text as="p" tone="dim">Nenhuma fonte para este título.</Text>}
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
            </section>
          ),
        },
        { key: 'subtitles', label: 'Legendas', content: <SubtitlesPanel query={meta.name} {...(imdb ? { imdbId: imdb.imdbId, season: imdb.season, episode: imdb.episode } : {})} /> },
      ]}
    />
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

  if (meta === 'loading') return <TitleSkeleton />;
  if (meta === 'error') {
    return (
      <div role="alert">
        <EmptyState
          icon={<Icon name="alert" />}
          titleAs="h1"
          title="Não foi possível carregar este item do addon"
          action={
            <Button variant="secondary" href={`#${addonPath(addonId)}`}>
              Voltar ao addon
            </Button>
          }
        />
      </div>
    );
  }
  return <AddonItem addonId={addonId} type={type} itemId={itemId} meta={meta} />;
}
