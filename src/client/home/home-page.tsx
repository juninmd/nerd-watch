import { Button, Carousel, EmptyState, Kbd, PageHeader, Skeleton, Stack } from '@juninmd/sonido';
import { type ReactNode, useState } from 'react';
import { navigate } from '../app/router.ts';
import { paletteKeyLabel } from '../app/shortcut-keys.ts';
import { TelegramFeed } from '../channels/telegram-feed.tsx';
import { openPickDialog } from '../library/pick-dialog.tsx';
import { ClearContinueWatchingButton, ContinueWatchingCards } from '../player/continue-watching.tsx';
import { yearStrip } from '../stats/insights.ts';
import { Icon } from '../ui/icon.tsx';
import { posterFlag } from '../ui/poster-badges.ts';
import { PosterCard } from '../ui/poster-card.tsx';
import { RetryState } from '../ui/retry-state.tsx';
import { addDays, localIsoDate } from '../ui/time-format.ts';
import { libraryItemPath, titlePath } from '../ui/title-link.ts';
import { heroSlides, progressLabel, upNextIndex } from './home-hero.ts';
import { resumeRoutes, useResumeEntries, watchingFraction } from './watching-progress.ts';
import { upNextPath } from './up-next-path.ts';
import { greetingFor, homeDigest, todayLabel } from './home-greeting.ts';
import { ForYouRail } from './for-you-rail.tsx';
import { HomeStage } from './home-stage.tsx';
import { STAGE_MAX, stageItems, stageResume } from './home-stage-model.ts';
import { TopTitlesRail } from './top-titles-rail.tsx';
import { type HomeSectionKey, homeSectionOrder, readHomeLayout, saveHomeLayout } from './home-layout.ts';
import { openHomeLayoutManager } from './home-layout-manager.tsx';
import { AddonTile, HomeStatus, HomeUpcoming, HomeYearStrip, SectionHead } from './home-sections.tsx';
import { homeKpis, sourceRows } from './home-status.ts';

import { useHomeData } from './use-home-data.ts';

export function HomePage() {
  const resumeEntries = useResumeEntries();
  const [resumeCount, setResumeCount] = useState(0);
  const [layout, setLayout] = useState(readHomeLayout);
  // Saudação e data ficam fixas na montagem: o h1 não pode mudar quando os dados chegam (o foco está nele).
  const [greeting] = useState(() => greetingFor(new Date().getHours()));
  const now = new Date();
  const todayText = todayLabel(now);
  const data = useHomeData(now.getFullYear());
  const { archive, addons } = data;
  const todayIso = localIsoDate(now);
  const tomorrowIso = localIsoDate(addDays(now, 1));

  const watching = Array.isArray(data.watching) ? data.watching : [];
  const upNext = Array.isArray(data.upNext) ? data.upNext : [];
  const { fresh: newByTitle, next: nextByTitle } = upNextIndex(upNext);
  const slides = heroSlides(watching, newByTitle, nextByTitle);
  const stage = stageItems(slides, Array.isArray(archive) ? archive : []);
  // Sem nada em andamento o palco projeta o acervo: a prateleira de domínio público continua de onde ele parou.
  const archiveFrom = slides.length === 0 ? STAGE_MAX : 0;
  const body = (() => {
    // Quem já está em "Continuar assistindo" não se repete em "Próximos episódios".
    const watchingIds = new Set(watching.map((w) => w.titleId));
    const upNextOnly = upNext.filter((u) => !watchingIds.has(u.titleId));
    const soon = data.entries.filter((e) => e.date === todayIso || e.date === tomorrowIso);
    const strip = data.stats ? yearStrip(data.stats, now.getMonth()) : null;
    const sections: Record<HomeSectionKey, ReactNode> = {
      status: data.healthInfo && (
        <HomeStatus
          kpis={Array.isArray(data.watching) && Array.isArray(data.upNext)
            ? homeKpis({ watching: watching.length, queued: upNext.length, entries: data.entries, todayIso })
            : []}
          rows={sourceRows(data.healthInfo, data.probes)}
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
          {watching.length > 0 && (
            <Carousel
              title="Em andamento"
              icon={<Icon name="play" size="sm" />}
              action={<Button variant="link" size="sm" href="#/library">Ver biblioteca</Button>}
            >
              {watching.map((item) => (
                <PosterCard
                  key={item.titleId}
                  title={item.title.title}
                  posterUrl={item.title.posterUrl}
                  meta={progressLabel(item, nextByTitle.get(item.titleId))}
                  status={item.watchStatus}
                  score={item.title.voteAverage}
                  flag={posterFlag(item.watchStatus, newByTitle.get(item.titleId))}
                  progress={watchingFraction(resumeEntries, resumeRoutes(item, nextByTitle.get(item.titleId)))}
                  onClick={() => navigate(libraryItemPath(item))}
                />
              ))}
            </Carousel>
          )}
          {/* Fora do trilho: dentro dele o card herda a largura de um pôster (160 px) e o texto quebra em 4 linhas. */}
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
      ),
      // Sem série em andamento com episódio seguinte, a seção some em vez de mostrar um trilho vazio.
      upnext: data.upNext === 'error' ? (
        <RetryState titleAs="h2" title="Não foi possível carregar os próximos episódios" onRetry={data.reloadQueue} />
      ) : upNextOnly.length > 0 && (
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
          action={<Button variant="link" size="sm" href="#/addons">Gerenciar</Button>}
        >
          {addons.map((addon) => (
            <AddonTile key={addon.id} addon={addon} />
          ))}
        </Carousel>
      ),
      public: archive === 'loading' ? (
        <Skeleton label="Carregando o acervo…" media />
      ) : archive === 'error' ? (
        <RetryState titleAs="h2" title="Acervo do Internet Archive indisponível agora" onRetry={data.reloadArchive} />
      ) : archive.length > archiveFrom ? (
        <Carousel
          title="Domínio público"
          icon={<Icon name="film" size="sm" />}
          action={<Button variant="link" size="sm" href="#/public-domain">Ver tudo</Button>}
        >
          {archive.slice(archiveFrom, archiveFrom + 10).map((m) => (
            <PosterCard
              key={m.identifier}
              title={m.title}
              posterUrl={m.thumbnailUrl}
              meta={m.year ?? undefined}
              isPublicDomain
              onClick={() => navigate(titlePath('archive', '_', m.identifier))}
            />
          ))}
        </Carousel>
      ) : null,
    };
    return (
      <div className="flex min-w-0 flex-col gap-8 pb-8 sm:gap-10">
        <Stack gap="lg" className="min-w-0">
          {homeSectionOrder(layout).filter((key) => sections[key]).map((key) => (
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

  // O cabeçalho fica fora do corpo (primeiro filho fixo do palco): o foco de teclado vai para o h1 ao abrir a tela, e
  // trocar o h1 quando os dados chegassem jogaria esse foco fora. Por isso a saudação é fixada na montagem.
  const header = (
    <PageHeader variant="plain"
      titleAs="h1"
      title={greeting}
      description={
        Array.isArray(data.watching) && Array.isArray(data.upNext)
          ? `${todayText} · ${homeDigest(watching.length, upNext.length)}`
          : todayText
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
  );
  return (
    <>
      <HomeStage header={header} items={stage} resume={stageResume(resumeEntries)} />
      {body}
    </>
  );
}
