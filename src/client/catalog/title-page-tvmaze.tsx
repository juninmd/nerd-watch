import { Button, Section, Text } from '@juninmd/sonido';
import { useEffect, useMemo, useState } from 'react';
import { getTvmazeMore, getTvmazeTitle, type TvmazeCastMember, type TvmazeDetailDto, type TvmazeMoreDto } from '../api/index.ts';
import type { EpisodeMarker } from '../library/episode-progress.ts';
import { markThrough } from '../library/mark-progress.ts';
import { playPath } from '../player/episode-play-model.ts';
import { pluralize } from '../ui/pluralize.ts';
import { scoreLabel } from '../ui/poster-badges.ts';
import { PosterCard } from '../ui/poster-card.tsx';
import { EpisodeBrowser } from './episode-browser.tsx';
import { type EpisodeView, seriesProgress } from './episode-browser-model.ts';
import { MyListButton, myListEntry } from './my-list-button.tsx';
import { openPersonModal } from './person-modal.tsx';
import { PlayTargetButton } from './play-target-button.tsx';
import { LinkButton, SideCard } from './side-card.tsx';
import { statusLabel } from './status-label.ts';
import { TitleError, TitleSkeleton } from './title-error.tsx';
import { TitleScreen } from './title-screen.tsx';
import { Agenda, Akas, Channels, Crew, ExternalLinks, Facts, Gallery } from './tvmaze-sections.tsx';
import { backgroundOf, episodeTypeTag, metaByEpisode, seasonSummaryText } from './tvmaze-view.ts';
import { useImdbRating } from './use-imdb-rating.ts';
import { logoRef, useTitleLogo } from './use-title-logo.ts';
import { useLoad } from './use-load.ts';

const CAST_PREVIEW = 12;

const markerOf = (d: TvmazeDetailDto): EpisodeMarker | null =>
  d.library?.current_season != null && d.library.current_episode != null
    ? { season: d.library.current_season, episode: d.library.current_episode }
    : null;

/** Segunda carga (elenco, equipe, galeria…): falha aqui só esconde as seções extras, a ficha básica já está na tela. */
const useMore = (id: string): TvmazeMoreDto | null => {
  const [more, setMore] = useState<TvmazeMoreDto | null>(null);
  useEffect(() => {
    let live = true;
    getTvmazeMore(id)
      .then((m) => live && setMore(m))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [id]);
  return more;
};

/** Elenco: capa, nome e personagem. Cada pessoa abre o modal com bio e outros trabalhos. */
function Cast({ cast, seriesTitle, showId }: { cast: TvmazeCastMember[]; seriesTitle: string; showId: number }) {
  const [all, setAll] = useState(false);
  if (cast.length === 0) return null;
  const extra = cast.length - CAST_PREVIEW;
  return (
    <Section title="Elenco">
      <div className="poster-grid">
        {(all ? cast : cast.slice(0, CAST_PREVIEW)).map((c) => {
          const role = c.character?.name ?? (c.self ? 'ele(a) mesmo(a)' : null);
          return (
            <PosterCard
              key={`${c.person.id}:${role}`}
              title={c.person.name}
              posterUrl={c.person.imageUrl}
              meta={role ? `${role}${c.voice ? ' (voz)' : ''}` : undefined}
              onClick={() =>
                openPersonModal({
                  id: c.person.id,
                  name: c.person.name,
                  imageUrl: c.person.imageUrl,
                  role: c.character?.name ?? null,
                  seriesTitle,
                  currentShowId: showId,
                })
              }
            />
          );
        })}
      </div>
      {extra > 0 && (
        <Button variant="secondary" size="sm" className="justify-self-start self-start" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Mostrar menos' : `Ver elenco completo (+${extra})`}
        </Button>
      )}
    </Section>
  );
}

function Source({ d, more }: { d: TvmazeDetailDto; more: TvmazeMoreDto | null }) {
  return (
    <SideCard title="Fonte">
      {more && <ExternalLinks more={more} />}
      <LinkButton href={d.pageUrl ?? d.attribution.url} block>
        Ver na TVmaze
      </LinkButton>
      {d.officialUrl && (
        <LinkButton href={d.officialUrl} block>
          Site oficial da série
        </LinkButton>
      )}
      <Text as="p" tone="dim" size="sm">
        Dados:{' '}
        <a href={d.attribution.url} target="_blank" rel="noopener noreferrer">
          TVmaze
        </a>
        , licença {d.attribution.license ?? 'CC BY-SA'}.
      </Text>
    </SideCard>
  );
}

function TvmazeDetail({ id, d, reload }: { id: string; d: TvmazeDetailDto; reload: () => void }) {
  const more = useMore(id);
  const imdbId = more?.externals.imdb ?? null;
  const imdb = useImdbRating('tv', imdbId ?? undefined);
  const logo = useTitleLogo(logoRef('tvmaze', id, 'tv'));
  const [marker, setMarker] = useState(() => markerOf(d));
  const [season, setSeason] = useState(
    () => markerOf(d)?.season ?? d.seasons.find((s) => s.seasonNumber > 0)?.seasonNumber ?? 1,
  );
  useEffect(() => setMarker(markerOf(d)), [d]);
  const meta = useMemo(() => metaByEpisode(more?.episodes ?? []), [more]);
  const seasons = useMemo(() => d.seasons.map((s) => ({ number: s.seasonNumber, name: s.name, count: s.episodes.length })), [d]);
  const score = scoreLabel(d.voteAverage);
  const total = seasons.reduce((n, s) => n + s.count, 0);

  /** As notas por episódio chegam na segunda carga; a lista em si já veio com a ficha. */
  const load = (n: number): Promise<EpisodeView[]> =>
    Promise.resolve(
      (d.seasons.find((s) => s.seasonNumber === n)?.episodes ?? []).map((ep) => {
        const extra = meta.get(`${n}:${ep.episodeNumber}`);
        return { ...ep, season: n, number: ep.episodeNumber, rating: extra?.rating ?? null, tag: episodeTypeTag(extra) };
      }),
    );

  return (
    <TitleScreen
      title={d.title}
      logo={logo}
      posterUrl={d.posterUrl}
      backdropUrl={backgroundOf(more?.images)}
      facts={[
        'Série',
        d.premiered?.slice(0, 4),
        score && `★ ${score}`,
        imdb,
        statusLabel(d.status),
        pluralize(total, 'episódio', 'episódios'),
        more?.genres.join(', '),
      ]}
      synopsis={d.overview}
      progress={seriesProgress(seasons, marker, d.library?.watch_status)}
      actions={
        <>
          <PlayTargetButton
            source="tvmaze"
            id={id}
            seasons={seasons}
            marker={marker}
            query={(season, episode) => (imdbId ? { imdbId, mediaType: 'tv', season, episode } : null)}
          />
          <MyListButton
            titleId={d.titleId}
            entry={myListEntry(d.library)}
            onChange={reload}
            relink={{ source: 'tvmaze', sourceId: id, title: d.title }}
          />
        </>
      }
      tabs={[
        {
          key: 'episodes',
          label: 'Episódios',
          content: (
            <EpisodeBrowser
              seriesTitle={d.title}
              seasons={seasons}
              season={season}
              onSeasonChange={setSeason}
              loadKey={more ? 'more' : ''}
              load={load}
              marker={marker}
              streams={(ep) =>
                imdbId
                  ? { imdbId, mediaType: 'tv', season: ep.season, episode: ep.number }
                  : {
                      unavailable: more
                        ? 'Sem id do IMDb para esta série: não dá para buscar streams.'
                        : 'Ainda carregando os dados da série; tente de novo em instantes.',
                    }
              }
              onMark={(ep) => markThrough(d.titleId, ep.season, ep.number, setMarker)}
              seasonNote={more ? seasonSummaryText(more, season) : ''}
              playPath={(ep) => playPath('tvmaze', id, ep.season, ep.number)}
            />
          ),
        },
        more !== null &&
          more.cast.length + more.crew.length > 0 && {
            key: 'people',
            label: 'Elenco e equipe',
            content: (
              <>
                <Cast cast={more.cast} seriesTitle={d.title} showId={Number(id)} />
                <Crew crew={more.crew} />
              </>
            ),
          },
        more !== null && more.images.length > 0 && { key: 'gallery', label: 'Galeria', content: <Gallery images={more.images} /> },
        {
          key: 'details',
          label: 'Detalhes',
          content: (
            <div className="title-details">
              {more && <Agenda more={more} />}
              {more && <Channels more={more} />}
              {more && <Facts more={more} />}
              {more && <Akas more={more} />}
              <Source d={d} more={more} />
            </div>
          ),
        },
      ]}
    />
  );
}

/** Ficha de série da TVmaze: episódios completos, elenco, equipe, agenda e ficha técnica. */
export function TvmazeTitle({ id }: { id: string }) {
  const { data: d, error, retry, reload } = useLoad(() => getTvmazeTitle(id), id);
  if (error) return <TitleError onRetry={retry} />;
  if (!d) return <TitleSkeleton />;
  return <TvmazeDetail id={id} d={d} reload={reload} />;
}
