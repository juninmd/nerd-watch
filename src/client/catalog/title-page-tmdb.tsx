import { Button, Card, EmptyState, Grid, Text } from '@juninmd/sonido';
import { useEffect, useRef, useState } from 'react';
import { TitleStreams } from '../addons/title-streams-panel.tsx';
import { getTmdbTitle, type TmdbDetailDto } from '../api/index.ts';
import type { EpisodeMarker } from '../library/episode-progress.ts';
import { RefreshMetadata } from '../library/refresh-metadata.tsx';
import { RelinkButton } from '../library/relink-dialog.tsx';
import { StatusActions } from '../library/status-actions.tsx';
import { AddToList } from '../lists/add-to-list.tsx';
import { stopIfOnPageIn } from '../player/player-dock.ts';
import { SubtitlesPanel } from '../player/subtitles.tsx';
import { releaseTorrentPlayers } from '../player/torrent-player.tsx';
import { TrailerFrame } from '../player/trailer-embed.tsx';
import { BackLink } from '../ui/back.tsx';
import { Icon } from '../ui/icon.tsx';
import { progressFromMarker } from './episode-browser-model.ts';
import { PlayTargetButton } from './play-target-button.tsx';
import { SideCard } from './side-card.tsx';
import { SourceCompare } from './source-compare-card.tsx';
import { TitleError, TitleSkeleton } from './title-error.tsx';
import { jumpTo, TitleHero } from './title-hero.tsx';
import { TmdbSeasons } from './title-page-seasons.tsx';
import { ProgressCard } from './title-side-view.tsx';
import { useImdbRating } from './use-imdb-rating.ts';
import { useLoad } from './use-load.ts';
import { WhereToWatch } from './where-to-watch.tsx';
import { parseStoredTags } from '../../shared/tags.ts';
import { statusLabel } from './status-label.ts';

const markerOf = (d: TmdbDetailDto): EpisodeMarker | null =>
  d.library?.current_season != null && d.library.current_episode != null
    ? { season: d.library.current_season, episode: d.library.current_episode }
    : null;

/** Anel "seu progresso" pelo marcador da biblioteca; especiais (temporada 0) ficam fora da conta. */
function TmdbProgress({ d, marker }: { d: TmdbDetailDto; marker: EpisodeMarker | null }) {
  const { watched, total } = progressFromMarker(
    d.seasons.map((s) => ({ number: s.seasonNumber, count: s.episodeCount })),
    marker,
  );
  return (
    <ProgressCard
      watched={watched}
      total={total}
      next={marker ? `T${marker.season} · Ep ${marker.episode} é onde você parou` : null}
    />
  );
}

/** Ficha de filme ou série da TMDB. */
export function TmdbTitle({ mediaType, id }: { mediaType: 'movie' | 'tv'; id: string }) {
  const { data: d, error, retry, reload } = useLoad(() => getTmdbTitle(mediaType, id), `${mediaType}/${id}`);
  const root = useRef<HTMLDivElement>(null);
  const where = useRef<HTMLDivElement>(null);
  // O cartão dos streams fica na coluna lateral; o vídeo vai para a principal, acima dos episódios.
  const [playerHost, setPlayerHost] = useState<HTMLDivElement | null>(null);
  const [marker, setMarker] = useState<EpisodeMarker | null>(null);
  const imdb = useImdbRating(mediaType, undefined, /^[1-9]\d{0,9}$/.test(id) ? Number(id) : undefined);
  useEffect(() => {
    if (d) setMarker(markerOf(d));
  }, [d]);
  // Sair da ficha fecha torrent e vídeo desta página, sem tocar no player minimizado.
  useEffect(() => {
    const el = root.current;
    return () => {
      if (!el) return;
      releaseTorrentPlayers(el);
      stopIfOnPageIn(el);
    };
  }, []);

  const body = error ? <TitleError onRetry={retry} /> : !d ? <TitleSkeleton /> : null;
  if (body || !d) return <div ref={root}>{body}</div>;
  const tv = mediaType === 'tv';
  // Título de demonstração/salvo sem id numérico não tem rota de reprodução nem comparação na TMDB.
  const playableTmdbId = /^[1-9]\d{0,9}$/.test(id);
  const year = d.releaseDate?.slice(0, 4) ?? null;
  // Para série, os addons exigem `tt…:temporada:episódio`; usamos onde você parou.
  const season = tv ? (d.library?.current_season ?? null) : null;
  const episode = tv ? (d.library?.current_episode ?? null) : null;
  return (
    <div ref={root}>
      <BackLink href="#/library" label="Voltar" useHistory />
      <TitleHero
        title={d.title}
        posterUrl={d.posterUrl}
        backdropUrl={d.backdropUrl}
        meta={[tv ? 'Série' : 'Filme', year ?? '–', d.voteAverage ? `⭐ ${d.voteAverage.toFixed(1)}` : null, imdb, d.cached ? 'dados salvos' : statusLabel(d.status)]}
        overview={d.overview}
        note={
          d.cached ? (
            <Text as="p" tone="dim" size="sm">
              A TMDB não respondeu; esta ficha veio do que já está salvo neste computador. Configure a{' '}
              <a href="#/credentials">TMDB_API_KEY</a> para atualizar capa, trailer e onde assistir.
            </Text>
          ) : null
        }
        actions={
          <>
            {tv && playableTmdbId && (
              <PlayTargetButton
                source="tmdb"
                id={id}
                seasons={d.seasons.map((s) => ({ number: s.seasonNumber, count: s.episodeCount }))}
                marker={marker}
                query={(season, episode) => ({ tmdbId: Number(id), mediaType: 'tv', season, episode })}
              />
            )}
            <Button variant={tv ? 'secondary' : 'primary'} onClick={() => jumpTo(where.current)}>
              {tv ? 'Onde assistir' : 'Ver fontes'}
            </Button>
            {d.trailerKey && (
              <Button variant="ghost" onClick={() => jumpTo(root.current?.querySelector<HTMLElement>('#trailer'))}>
                Trailer
              </Button>
            )}
          </>
        }
      />
      <Grid min="320px" max={2} gap="xl" className="xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div>
          <TrailerFrame trailerKey={d.trailerKey} />
          <div ref={setPlayerHost} />
          {tv && (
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
          )}
          {!tv && (
            <EmptyState
              icon={<Icon name="film" />}
              title="Filmes protegidos por direitos autorais não são reproduzidos dentro do app"
              description={
                <>
                  Use os streamings ao lado, ou confira o acervo de <a href="#/public-domain">domínio público</a> se
                  este título já for livre.
                </>
              }
            />
          )}
        </div>
        <div>
          {tv && <TmdbProgress d={d} marker={marker} />}
          <div
            id="where-card"
            tabIndex={-1}
            ref={where}
            className="focus-visible:[outline:2px_solid_var(--sn-color-accent-2)] focus-visible:[outline-offset:3px]"
          >
            <Card padding="md">
              <WhereToWatch providers={d.watchProviders} />
            </Card>
          </div>
          <SideCard title="Sua lista">
            <StatusActions
              titleId={d.titleId}
              entryId={d.library?.id ?? null}
              watchStatus={d.library?.watch_status ?? null}
              rating={d.library?.rating ?? null}
              rewatchCount={d.library?.rewatch_count ?? 0}
              tags={parseStoredTags(d.library?.tags ?? null)}
              onChange={reload}
            />
            {d.library && (
              <div>
                <RelinkButton titleId={d.titleId} current={{ source: 'tmdb', sourceId: id }} initialQuery={d.title} />
              </div>
            )}
            <div>
              <AddToList titleId={d.titleId} />
            </div>
            <div>
              <RefreshMetadata titleId={d.titleId} onDone={reload} />
            </div>
          </SideCard>
          {tv && playableTmdbId && (
            <SideCard title="Fontes">
              <SourceCompare tmdbId={id} />
            </SideCard>
          )}
          <SideCard title="Legendas">
            <SubtitlesPanel tmdbId={Number(id)} mediaType={mediaType} season={season} episode={episode} />
          </SideCard>
        </div>
      </Grid>
      <div className="mt-6">
        {/* Id não numérico (título manual/demo) não tem como consultar addons: o servidor responde 400. */}
        {playableTmdbId && (
          <TitleStreams
            // Nome/ano permitem achar o item em addons que só entendem id próprio (`afhd:…`).
            query={{ tmdbId: Number(id), mediaType, season, episode, title: d.title, year }}
            title={d.title}
            posterUrl={d.posterUrl}
            playerHost={playerHost}
          />
        )}
      </div>
    </div>
  );
}
