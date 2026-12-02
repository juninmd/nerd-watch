import { Carousel } from '@juninmd/sonido';
import type { StatsTopTitleDto } from '../api/stats.ts';
import { navigate } from '../app/router.ts';
import { Icon } from '../ui/icon.tsx';
import { PosterCard } from '../ui/poster-card.tsx';
import { titlePath } from '../ui/title-link.ts';

/** Top 10 do ano: os títulos com mais atividade no histórico, em cartões numerados. */
export function TopTitlesRail({ titles, year }: { titles: StatsTopTitleDto[]; year: number }) {
  return (
    <Carousel title={`Top 10 de ${year}`} icon={<Icon name="flame" size="sm" />} itemWidth={176} rail="auto">
      {titles.map((t, i) => (
        <PosterCard
          key={t.titleId}
          rank={i + 1}
          title={t.title}
          posterUrl={t.posterUrl}
          meta={t.count === 1 ? '1 exibição no ano' : `${t.count} exibições no ano`}
          onClick={() => navigate(titlePath(t.source, t.mediaType, t.sourceId))}
        />
      ))}
    </Carousel>
  );
}
