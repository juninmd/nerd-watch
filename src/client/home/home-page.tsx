import { Button, EmptyState, Kbd, Skeleton } from '@juninmd/sonido';
import { type ReactNode, useMemo, useState } from 'react';
import { navigate } from '../app/router.ts';
import { paletteKeyLabel } from '../app/shortcut-keys.ts';
import { TelegramFeed } from '../channels/telegram-feed.tsx';
import { ClearContinueWatchingButton, ContinueWatchingCards } from '../player/continue-watching.tsx';
import { yearStrip } from '../stats/insights.ts';
import { Icon } from '../ui/icon.tsx';
import { posterFlag } from '../ui/poster-badges.ts';
import { PosterCard } from '../ui/poster-card.tsx';
import { Rail } from '../ui/rail.tsx';
import { RetryState } from '../ui/retry-state.tsx';
import { addDays, localIsoDate } from '../ui/time-format.ts';
import { libraryItemPath, titlePath } from '../ui/title-link.ts';
import { ForYouRail } from './for-you-rail.tsx';
import { HomeBillboard } from './home-billboard.tsx';
import { FEATURED_MAX, featuredItems } from './home-billboard-model.ts';
import { greetingFor, homeDigest, todayLabel } from './home-greeting.ts';
import { heroSlides, progressLabel, upNextIndex } from './home-hero.ts';
import { type HomeSectionKey, homeSectionOrder, readHomeLayout, saveHomeLayout } from './home-layout.ts';
import { openHomeLayoutManager } from './home-layout-manager.tsx';
import { HomePrompt } from './home-prompt.tsx';
import { AddonTile, HomeStatus, HomeUpcoming, HomeYearStrip } from './home-sections.tsx';
import { homeKpis, sourceRows } from './home-status.ts';
import { shortFilms } from './short-films.ts';
import { ShortFilmsRail, TrendingRail } from './showcase-rails.tsx';
import { TopTitlesRail } from './top-titles-rail.tsx';
import { interleave, trendingLabels } from './trending-model.ts';
import { upNextPath } from './up-next-path.ts';
import { useHomeData } from './use-home-data.ts';
import { resumeRoutes, useResumeEntries, watchingFraction } from './watching-progress.ts';
import { episodeLabel } from '../../shared/episode-label.ts';

const list = <T,>(value: T[] | string | null): T[] => (Array.isArray(value) ? value : []);

export function HomePage() {
  const resumeEntries = useResumeEntries();
  const [resumeCount, setResumeCount] = useState(0);
  const [layout, setLayout] = useState(readHomeLayout);
  // Saudação fixa na montagem: o h1 não pode mudar quando os dados chegam (o foco está nele).
  const [greeting] = useState(() => greetingFor(new Date().getHours()));
  const now = new Date();
  const data = useHomeData(now.getFullYear());
  const { archive, addons } = data;
  const todayIso = localIsoDate(now);
  const tomorrowIso = localIsoDate(addDays(now, 1));

  const watching = list(data.watching);
  const upNext = list(data.upNext);
  const { fresh: newByTitle, next: nextByTitle } = useMemo(() => upNextIndex(upNext), [data.upNext]);
  const slides = heroSlides(watching, newByTitle, nextByTitle);
  const { trending } = data;
  const labels = trendingLabels(trending?.period ?? 'popular');
  const hot = useMemo(() => (trending ? interleave(trending.shows, trending.movies) : []), [trending]);
  // Sem nada em andamento, o destaque espera o "Em alta" para não trocar de título na frente da pessoa.
  const waitingTrending = trending === null && slides.length === 0;
  const featured = waitingTrending ? [] : featuredItems(slides, list(archive), hot, labels.kicker);
  const films = shortFilms(data.session);
  const fractions = new Map(
    watching.flatMap((item) => {
      const seen = watchingFraction(resumeEntries, resumeRoutes(item, nextByTitle.get(item.titleId)));
      return seen === undefined ? [] : [[item.titleId, seen] as const];
    }),
  );
  const loadingFeatured = data.watching === 'loading' || waitingTrending || (featured.length === 0 && archive === 'loading');
  const hasBillboard = featured.length > 0 || loadingFeatured;
  // Sem nada em andamento o destaque mostra o acervo: a prateleira continua de onde ele parou.
  const archiveFrom = slides.length === 0 && !featured.some((f) => f.trending) ? FEATURED_MAX : 0;
  // Quem já está em "Em andamento" não se repete em "Próximos episódios".
  const watchingIds = new Set(watching.map((w) => w.titleId));
  const upNextOnly = upNext.filter((u) => !watchingIds.has(u.titleId));
  const soon = data.entries.filter((e) => e.date === todayIso || e.date === tomorrowIso);
  const strip = data.stats ? yearStrip(data.stats) : null;

  const watchingSection = (
    <>
      {watching.length > 0 && (
        <Rail title="Em andamento" action={<Button variant="link" size="sm" href="#/library">Ver biblioteca</Button>}>
          {watching.map((item) => (
            <PosterCard
              key={item.titleId}
              title={item.title.title}
              posterUrl={item.title.posterUrl}
              meta={progressLabel(item, nextByTitle.get(item.titleId))}
              score={item.title.voteAverage}
              flag={posterFlag(item.watchStatus, newByTitle.get(item.titleId))}
              progress={fractions.get(item.titleId)}
              onClick={() => navigate(libraryItemPath(item))}
            />
          ))}
        </Rail>
      )}
      {data.watching === 'loading' && <Skeleton label="Carregando títulos em andamento…" media />}
      {data.watching === 'error' && (
        <RetryState titleAs="h2" title="Não foi possível carregar os títulos em andamento" onRetry={data.reloadWatching} />
      )}
      {Array.isArray(data.watching) && watching.length === 0 && resumeCount === 0 && (
        <EmptyState
          title="Nada em andamento"
          description={
            <>
              Busque algo (<Kbd>{paletteKeyLabel(navigator.platform)}</Kbd>) e marque como "assistindo"
            </>
          }
        />
      )}
    </>
  );

  /** Só o que tem conteúdo entra; seção vazia ocupa espaço sem dizer nada. */
  const sections: Record<HomeSectionKey, ReactNode> = {
    resume: (
      <div hidden={resumeCount === 0}>
        <Rail title="Continuar assistindo" shape="wide" action={<ClearContinueWatchingButton />}>
          <ContinueWatchingCards onCountChange={setResumeCount} />
        </Rail>
      </div>
    ),
    short: films.length > 0 && <ShortFilmsRail films={films} />,
    topmovies: trending && trending.movies.length > 0 && <TrendingRail title={labels.movies} items={trending.movies} />,
    topshows: trending && trending.shows.length > 0 && <TrendingRail title={labels.shows} items={trending.shows} />,
    watching: watchingSection,
    upnext:
      data.upNext === 'error' ? (
        <RetryState titleAs="h2" title="Não foi possível carregar os próximos episódios" onRetry={data.reloadQueue} />
      ) : (
        upNextOnly.length > 0 && (
          <Rail title="Próximos episódios">
            {upNextOnly.map((item) => (
              <PosterCard
                key={`${item.titleId}:${item.seasonNumber}:${item.episodeNumber}`}
                title={item.title.title}
                posterUrl={item.title.posterUrl}
                meta={`${episodeLabel(item.seasonNumber, item.episodeNumber)}${item.episodeName ? `: ${item.episodeName}` : ''}`}
                flag={posterFlag('watching', item.newEpisodes)}
                onClick={() => navigate(upNextPath(item))}
              />
            ))}
          </Rail>
        )
      ),
    soon: soon.length > 0 && <HomeUpcoming entries={soon} todayIso={todayIso} />,
    foryou: <ForYouRail />,
    channels: <TelegramFeed hideWhenEmpty />,
    addons: addons.length > 0 && (
      <Rail title="Dos seus addons" shape="wide" action={<Button variant="link" size="sm" href="#/addons">Gerenciar</Button>}>
        {addons.map((addon) => (
          <AddonTile key={addon.id} addon={addon} />
        ))}
      </Rail>
    ),
    public:
      archive === 'loading' ? (
        <Skeleton label="Carregando o acervo…" media />
      ) : archive === 'error' ? (
        <RetryState titleAs="h2" title="Acervo do Internet Archive indisponível agora" onRetry={data.reloadArchive} />
      ) : (
        archive.length > archiveFrom && (
          <Rail title="Domínio público" action={<Button variant="link" size="sm" href="#/public-domain">Ver tudo</Button>}>
            {archive.slice(archiveFrom, archiveFrom + 12).map((m) => (
              <PosterCard
                key={m.identifier}
                title={m.title}
                posterUrl={m.thumbnailUrl}
                meta={m.year ?? undefined}
                isPublicDomain
                onClick={() => navigate(titlePath('archive', '_', m.identifier))}
              />
            ))}
          </Rail>
        )
      ),
    top: data.stats !== null && data.stats.topTitles.length > 0 && <TopTitlesRail titles={data.stats.topTitles} year={data.stats.year} />,
    year: strip && <HomeYearStrip strip={strip} />,
    status: data.healthInfo && (
      <HomeStatus
        kpis={
          Array.isArray(data.watching) && Array.isArray(data.upNext)
            ? homeKpis({ watching: watching.length, queued: upNext.length, entries: data.entries, todayIso })
            : []
        }
        rows={sourceRows(data.healthInfo, data.probes)}
      />
    ),
  };

  return (
    <>
      {/* Sempre o mesmo h1: com destaque na tela ele fica só para leitor de tela, sem remontar e perder o foco. */}
      <header className={hasBillboard ? 'sr-only' : 'page-head'}>
        <div className="page-head__text">
          <h1 className="page-head__title">{greeting}</h1>
          <p className="page-head__desc">
            {todayLabel(now)}
            {Array.isArray(data.watching) && Array.isArray(data.upNext) && ` · ${homeDigest(watching.length, upNext.length)}`}
          </p>
        </div>
      </header>
      <HomePrompt />
      {hasBillboard && <HomeBillboard items={featured} fractions={fractions} />}
      {homeSectionOrder(layout)
        .filter((key) => sections[key])
        .map((key) => (
          <div key={key} className="home-section">
            {sections[key]}
          </div>
        ))}
      <div className="flex justify-center">
        <Button
          variant="ghost"
          size="sm"
          iconStart={<Icon name="sliders" size="sm" />}
          onClick={() =>
            openHomeLayoutManager({
              prefs: layout,
              onChange: (next) => {
                setLayout(next);
                saveHomeLayout(next);
              },
            })
          }
        >
          Organizar início
        </Button>
      </div>
    </>
  );
}
