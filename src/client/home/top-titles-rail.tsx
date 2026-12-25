import type { StatsTopTitleDto } from '../api/stats.ts';
import { navigate } from '../app/router.ts';
import { PosterCard } from '../ui/poster-card.tsx';
import { Rail } from '../ui/rail.tsx';
import { titlePath } from '../ui/title-link.ts';

/** Top 10 do ano: os títulos com mais atividade no histórico, em cartões numerados. */
export function TopTitlesRail({ titles, year }: { titles: StatsTopTitleDto[]; year: number }) {
  return (
    <Rail title={`Top 10 de ${year}`} hint="o que você mais viu" shape="ranked">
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
    </Rail>
  );
}
