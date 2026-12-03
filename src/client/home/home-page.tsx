import { Button, Carousel, EmptyState, Kbd, PageHeader, Skeleton, Stack } from '@juninmd/sonido';
import { type ReactNode, useEffect, useState } from 'react';
import { healthSources, type SourceProbeDto } from '../api/health.ts';
import {
  type ArchiveSearchResponse,
  type CalendarEntryDto,
  getCalendar,
  getStats,
  type HealthResponse,
  health,
  type LibraryItemDto,
  listLibrary,
  listUpNext,
  searchArchive,
  type UpNextItemDto,
} from '../api/index.ts';
import { type AddonDto, listAddons } from '../api/stremio.ts';
import { navigate } from '../app/router.ts';
import { paletteKeyLabel } from '../app/shortcut-keys.ts';
import { useAbortable } from '../app/use-abortable.ts';
import type { StatsResponse } from '../api/stats.ts';
import { TelegramFeed } from '../channels/telegram-feed.tsx';
import { openPickDialog } from '../library/pick-dialog.tsx';
import { ClearContinueWatchingButton, ContinueWatchingCards } from '../player/continue-watching.tsx';
import { yearStrip } from '../stats/insights.ts';
import { Icon } from '../ui/icon.tsx';
import { posterFlag } from '../ui/poster-badges.ts';
import { PosterCard } from '../ui/poster-card.tsx';
import { RetryState } from '../ui/retry-state.tsx';
import { addDays, browserTimeZone, localIsoDate } from '../ui/time-format.ts';
import { libraryItemPath, titlePath } from '../ui/title-link.ts';
import { heroSlides, progressLabel, upNextIndex } from './home-hero.ts';
import { upNextPath } from './up-next-path.ts';
import { greetingFor, homeDigest, todayLabel } from './home-greeting.ts';
import { ForYouRail } from './for-you-rail.tsx';
import { HomeHeroCarousel } from './home-hero-carousel.tsx';
import { TopTitlesRail } from './top-titles-rail.tsx';
import { type HomeSectionKey, homeSectionOrder, readHomeLayout, saveHomeLayout } from './home-layout.ts';
import { openHomeLayoutManager } from './home-layout-manager.tsx';
import { AddonTile, HomeStatus, HomeUpcoming, HomeYearStrip, SectionHead } from './home-sections.tsx';
import { homeKpis, sourceRows } from './home-status.ts';

/** Health é só flags para a casca: se ele falhar, o conteúdo local ainda deve aparecer. */
const OFFLINE_HEALTH: HealthResponse = {
  ok: false,
  tmdbEnabled: false,
  openSubtitlesEnabled: false,
  torrentEnabled: false,
  telegramBotEnabled: false,
  notifyEnabled: false,
  notifyLeadDays: 0,
  accessEnabled: false,
};

interface HomeData {
  h: HealthResponse;
  watching: LibraryItemDto[];
  entries: CalendarEntryDto[];
  upNext: UpNextItemDto[];
  stats: StatsResponse | null;
  probes: SourceProbeDto[];
}

export function HomePage() {
  const [data, setData] = useState<HomeData | 'loading' | 'error'>('loading');
  const [archive, setArchive] = useState<ArchiveSearchResponse['results'] | null>(null);
  const [addons, setAddons] = useState<AddonDto[]>([]);
  const [resumeCount, setResumeCount] = useState(0);
  const [layout, setLayout] = useState(readHomeLayout);
  // Saudação e data ficam fixas na montagem: o h1 não pode mudar quando os dados chegam (o foco está nele).
  const [greeting] = useState(() => greetingFor(new Date().getHours()));
  const now = new Date();
  const todayText = todayLabel(now);
  const { signal, reload } = useAbortable();
  const todayIso = localIsoDate(now);
  const tomorrowIso = localIsoDate(addDays(now, 1));

  useEffect(() => {
    // O acervo do Internet Archive depende de rede externa: sai do caminho da primeira pintura. A tela aparece
    // assim que os dados locais chegam e o trilho de domínio público se preenche quando o Archive responder.
    void searchArchive('', 'all', signal)
      .catch(() => ({ results: [] }))
      .then((res) => !signal.aborted && setArchive(res.results));
    // Addon é extra: sem resposta, o resto da tela continua.
    void listAddons(signal)
      .then((list) => !signal.aborted && setAddons(list))
      .catch(() => undefined);
    setData('loading');
    Promise.all([
      health(signal).catch(() => OFFLINE_HEALTH),
      listLibrary('watching', signal).catch(() => ({ items: [] as LibraryItemDto[] })),
      getCalendar(2, signal).catch(() => ({ entries: [] as CalendarEntryDto[] })),
      listUpNext(12, signal).catch(() => ({ items: [] as UpNextItemDto[] })),
      getStats({ year: now.getFullYear(), tz: browserTimeZone(), hpd: 1 }, signal).catch(() => null),
      healthSources(signal).catch(() => ({ sources: [] as SourceProbeDto[] })),
    ])
      .then(([h, watching, calendar, upNext, stats, probes]) => {
        if (!signal.aborted)
          setData({
            h,
            watching: watching.items,
            entries: calendar.entries,
            upNext: upNext.items,
            stats,
            probes: probes.sources,
          });
      })
      .catch(() => !signal.aborted && setData('error'));
  }, [signal]);

  const body = (() => {
    if (data === 'loading') return <Skeleton label="Carregando o início…" rows={6} media />;
    if (data === 'error')
      return <RetryState title="Não foi possível carregar o início agora" onRetry={reload} />;
    const { fresh: newByTitle, next: nextByTitle } = upNextIndex(data.upNext);
    const slides = heroSlides(data.watching, newByTitle, nextByTitle);
    // Quem já está em "Continuar assistindo" não se repete em "Próximos episódios".
    const watchingIds = new Set(data.watching.map((w) => w.titleId));
    const upNextOnly = data.upNext.filter((u) => !watchingIds.has(u.titleId));
    const soon = data.entries.filter((e) => e.date === todayIso || e.date === tomorrowIso);
    const strip = data.stats ? yearStrip(data.stats, now.getMonth()) : null;
    const sections: Record<HomeSectionKey, ReactNode> = {
      status: (
        <HomeStatus
          kpis={homeKpis({
            watching: data.watching.length,
            queued: data.upNext.length,
            entries: data.entries,
            todayIso,
          })}
          rows={sourceRows(data.h, data.probes)}
        />
      ),
      year: strip && <HomeYearStrip strip={strip} />,
      watching: (
        <>
          {/* Cards 16:9 e pôsteres 2:3 em um mesmo trilho esticam os cards baixos até a altura do pôster: ficam em trilhos separados. */}
          <div hidden={resumeCount === 0}>
            <Carousel
              title="Continuar assistindo"
              itemWidth={300}
              icon={<Icon name="play" size="sm" />}
              action={<ClearContinueWatchingButton />}
            >
              <ContinueWatchingCards onCountChange={setResumeCount} />
            </Carousel>
          </div>
          {data.watching.length > 0 && (
            <Carousel
              title="Em andamento"
              icon={<Icon name="play" size="sm" />}
              action={<Button variant="link" size="sm" href="#/library">Ver biblioteca</Button>}
            >
              {data.watching.map((item) => (
                <PosterCard
                  key={item.titleId}
                  title={item.title.title}
                  posterUrl={item.title.posterUrl}
                  meta={progressLabel(item, nextByTitle.get(item.titleId))}
                  status={item.watchStatus}
                  score={item.title.voteAverage}
                  flag={posterFlag(item.watchStatus, newByTitle.get(item.titleId))}
                  onClick={() => navigate(libraryItemPath(item))}
                />
              ))}
            </Carousel>
          )}
          {/* Fora do trilho: dentro dele o card herda a largura de um pôster (160 px) e o texto quebra em 4 linhas. */}
          {data.watching.length === 0 && resumeCount === 0 && (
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
      ),
      // Sem série em andamento com episódio seguinte, a seção some em vez de mostrar um trilho vazio.
      upnext: upNextOnly.length > 0 && (
        <Carousel title="Próximos episódios" icon={<Icon name="play" size="sm" />}>
          {upNextOnly.map((item) => (
            <PosterCard
              key={`${item.titleId}:${item.seasonNumber}:${item.episodeNumber}`}
              title={item.title.title}
              posterUrl={item.title.posterUrl}
              meta={`T${item.seasonNumber} · Ep ${item.episodeNumber}${item.episodeName ? `: ${item.episodeName}` : ''}`}
              flag={item.newEpisodes > 0 ? posterFlag('watching', item.newEpisodes) : null}
              onClick={() => navigate(upNextPath(item))}
            />
          ))}
        </Carousel>
      ),
      // Ranking do ano por atividade: o mesmo dado das estatísticas, em cartões grandes com a posição.
      top: data.stats !== null && data.stats.topTitles.length > 0 && (
        <TopTitlesRail titles={data.stats.topTitles} year={data.stats.year} />
      ),
      // Seção vazia só ocupa espaço: some quando não há lançamento nos dois dias.
      soon: soon.length > 0 && (
        <section>
          <SectionHead icon="calendar" title="Hoje e amanhã" link={{ href: '#/agenda', label: 'Ver agenda' }} />
          <HomeUpcoming entries={soon} todayIso={todayIso} />
        </section>
      ),
      foryou: <ForYouRail />,
      channels: <TelegramFeed hideWhenEmpty />,
      addons: addons.length > 0 && (
        <Carousel
          title="Dos seus addons"
          icon={<Icon name="puzzle" size="sm" />}
          action={<a href="#/addons">Gerenciar</a>}
        >
          {addons.map((addon) => (
            <AddonTile key={addon.id} addon={addon} />
          ))}
        </Carousel>
      ),
      public: (
        <>
          <Carousel
            title="Domínio público"
            icon={<Icon name="film" size="sm" />}
            action={
              <Button variant="link" size="sm" href="#/public-domain">
                Ver tudo
              </Button>
            }
          >
            {archive === null ? (
              <Skeleton label="Carregando o acervo…" media />
            ) : (
              archive.slice(0, 10).map((m) => (
                <PosterCard
                  key={m.identifier}
                  title={m.title}
                  posterUrl={m.thumbnailUrl}
                  meta={m.year ?? undefined}
                  isPublicDomain
                  onClick={() => navigate(titlePath('archive', '_', m.identifier))}
                />
              ))
            )}
          </Carousel>
          {/* Fora do trilho, pelo mesmo motivo do "Continuar assistindo": o texto precisa de largura de bloco. */}
          {archive?.length === 0 && (
            <EmptyState
              title="Acervo do Internet Archive indisponível agora"
              description={<a href="#/public-domain">tentar na página do acervo</a>}
            />
          )}
        </>
      ),
    };
    return (
      <div className="flex min-w-0 flex-col gap-8 pb-8 sm:gap-10">
        {slides.length > 0 && <HomeHeroCarousel slides={slides} />}
        <Stack gap="lg" className="min-w-0">
          {homeSectionOrder(layout).map((key) => (
            <div
              key={key}
              className={
                key === 'status'
                  ? 'border-t border-[var(--sn-color-border-soft)] pt-6 opacity-95 sm:pt-8'
                  : key === 'year'
                    ? 'rounded-[var(--sn-radius-lg)]'
                    : 'min-w-0'
              }
            >
              {sections[key]}
            </div>
          ))}
        </Stack>
      </div>
    );
  })();
  const changeLayout = (p: typeof layout) => {
    setLayout(p);
    saveHomeLayout(p);
  };

  // O cabeçalho fica fora do corpo: o foco de teclado vai para o h1 ao abrir a tela, e trocar o h1 quando os
  // dados chegassem jogaria esse foco fora. Por isso a saudação é fixada na montagem; o resumo abaixo muda à vontade.
  return (
    <>
      <PageHeader variant="plain"
        className="mb-2 [&_h1]:text-lg"
        titleAs="h1"
        title={greeting}
        description={
          data !== 'loading' && data !== 'error'
            ? `${todayText} · ${homeDigest(data.watching.length, data.upNext.length)}`
            : 'O que você está assistindo, o que sai hoje e amanhã, o que chegou nos seus canais e clássicos de domínio público.'
        }
        actions={
          <Stack direction="row" gap="sm" wrap className="max-[560px]:w-full max-[560px]:[&>*]:flex-1">
            <Button variant="ghost" iconStart={<Icon name="dice" size="sm" />} onClick={openPickDialog}>
              O que assistir hoje
            </Button>
            <Button
              variant="ghost"
              iconStart={<Icon name="sliders" size="sm" />}
              onClick={() => openHomeLayoutManager({ prefs: layout, onChange: changeLayout })}
            >
              Organizar início
            </Button>
          </Stack>
        }
      />
      {body}
    </>
  );
}
