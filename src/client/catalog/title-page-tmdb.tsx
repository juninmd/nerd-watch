import { Button, Text } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { TitleStreams } from '../addons/title-streams-panel.tsx';
import { getTmdbTitle, type TmdbDetailDto } from '../api/index.ts';
import type { EpisodeMarker } from '../library/episode-progress.ts';
import { stopIfOnPageIn } from '../player/player-dock.ts';
import { SubtitlesPanel } from '../player/subtitles.tsx';
import { releaseTorrentPlayers } from '../player/torrent-player.tsx';
import { Icon } from '../ui/icon.tsx';
import { scoreLabel } from '../ui/poster-badges.ts';
import { seriesProgress } from './episode-browser-model.ts';
import { MyListButton, myListEntry } from './my-list-button.tsx';
import { PlayTargetButton } from './play-target-button.tsx';
import { SideCard } from './side-card.tsx';
import { SourceCompare } from './source-compare-card.tsx';
import { statusLabel } from './status-label.ts';
import { TitleError, TitleSkeleton } from './title-error.tsx';
import { TmdbSeasons } from './title-page-seasons.tsx';
import { PlayerSlot, TitleScreen, useTitleTab } from './title-screen.tsx';
import { TrailerButton } from './trailer-button.tsx';
import { useImdbRating } from './use-imdb-rating.ts';
import { useLoad } from './use-load.ts';
import { logoRef, useTitleLogo } from './use-title-logo.ts';
import { WhereToWatch } from './where-to-watch.tsx';

const markerOf = (d: TmdbDetailDto): EpisodeMarker | null =>
  d.library?.current_season != null && d.library.current_episode != null
    ? { season: d.library.current_season, episode: d.library.current_episode }
    : null;

/** Ficha de filme ou série da TMDB. */
export function TmdbTitle({ mediaType, id }: { mediaType: 'movie' | 'tv'; id: string }) {
  const { data: d, error, retry, reload } = useLoad(() => getTmdbTitle(mediaType, id), `${mediaType}/${id}`);
  // A lista de fontes fica em uma aba; o vídeo vai para o palco, acima delas.
  const [playerHost, setPlayerHost] = useState<HTMLDivElement | null>(null);
  const [marker, setMarker] = useState<EpisodeMarker | null>(null);
  const { tab, onTab, jump } = useTitleTab();
  // Título de demonstração/salvo sem id numérico não tem rota de reprodução, addons nem comparação.
  const numericId = /^[1-9]\d{0,9}$/.test(id) ? Number(id) : undefined;
  const imdb = useImdbRating(mediaType, undefined, numericId);
  const logo = useTitleLogo(logoRef('tmdb', id, mediaType));
  useEffect(() => {
    if (d) setMarker(markerOf(d));
  }, [d]);
  // Sair da ficha fecha torrent e vídeo desta página, sem tocar no player minimizado.
  useEffect(() => {
    if (!playerHost) return;
    return () => {
      releaseTorrentPlayers(playerHost);
      stopIfOnPageIn(playerHost);
    };
  }, [playerHost]);

  if (error) return <TitleError onRetry={retry} />;
  if (!d) return <TitleSkeleton />;
  const tv = mediaType === 'tv';
  const year = d.releaseDate?.slice(0, 4) ?? null;
  const score = scoreLabel(d.voteAverage);
  const seasons = d.seasons.map((s) => ({ number: s.seasonNumber, count: s.episodeCount }));
  // Para série, os addons exigem `tt…:temporada:episódio`; usamos onde você parou.
  const season = tv ? (d.library?.current_season ?? null) : null;
  const episode = tv ? (d.library?.current_episode ?? null) : null;
  return (
    <TitleScreen
      title={d.title}
      logo={logo}
      posterUrl={d.posterUrl}
      backdropUrl={d.backdropUrl}
      facts={[tv ? 'Série' : 'Filme', year, score && `★ ${score}`, imdb, d.cached ? 'dados salvos' : statusLabel(d.status)]}
      synopsis={d.overview}
      progress={tv ? seriesProgress(seasons, marker, d.library?.watch_status) : null}
      note={
        d.cached ? (
          <Text as="p" tone="dim" size="sm">
            Esta ficha veio do que já está salvo neste computador, sem dados novos da TMDB. Se a{' '}
            <a href="#/credentials">TMDB_API_KEY</a> ainda não foi configurada, é ela que traz capa, trailer e onde assistir.
          </Text>
        ) : null
      }
      actions={
        <>
          {tv && numericId !== undefined && (
            <PlayTargetButton
              source="tmdb"
              id={id}
              seasons={seasons}
              marker={marker}
              query={(season, episode) => ({ tmdbId: numericId, mediaType: 'tv', season, episode })}
            />
          )}
          {!tv && (
            <Button variant="primary" size="lg" iconStart={<Icon name="play" />} onClick={() => jump('where')}>
              Ver fontes
            </Button>
          )}
          <MyListButton
            titleId={d.titleId}
            entry={myListEntry(d.library)}
            onChange={reload}
            relink={{ source: 'tmdb', sourceId: id, title: d.title }}
            refreshable
          />
          <TrailerButton trailerKey={d.trailerKey} title={d.title} />
        </>
      }
      stage={<PlayerSlot hostRef={setPlayerHost} />}
      tab={tab}
      onTab={onTab}
      tabs={[
        tv && {
          key: 'episodes',
          label: 'Episódios',
          content: (
            <TmdbSeasons
              tmdbId={id}
              seriesTitle={d.title}
              seasons={d.seasons}
              titleId={d.titleId}
              inLibrary={Boolean(d.library)}
              marker={marker}
              onMarkerChange={setMarker}
              refreshParent={reload}
            />
          ),
        },
        {
          key: 'where',
          label: 'Onde assistir',
          eager: true,
          content: (
            <>
              <SideCard>
                <WhereToWatch providers={d.watchProviders} />
              </SideCard>
              {numericId !== undefined && (
                <TitleStreams
                  // Nome/ano permitem achar o item em addons que só entendem id próprio (`afhd:…`).
                  query={{ tmdbId: numericId, mediaType, season, episode, title: d.title, year }}
                  title={d.title}
                  posterUrl={d.posterUrl}
                  playerHost={playerHost}
                />
              )}
              {!tv && (
                <Text as="p" tone="dim" size="sm">
                  O app não hospeda filmes protegidos: use um dos serviços acima ou veja se o título está no acervo de{' '}
                  <a href="#/public-domain">domínio público</a>.
                </Text>
              )}
            </>
          ),
        },
        {
          key: 'subtitles',
          label: 'Legendas',
          content: <SubtitlesPanel tmdbId={numericId} mediaType={mediaType} season={season} episode={episode} />,
        },
        tv && numericId !== undefined && { key: 'compare', label: 'Comparar fontes', content: <SourceCompare tmdbId={id} /> },
      ]}
    />
  );
}
