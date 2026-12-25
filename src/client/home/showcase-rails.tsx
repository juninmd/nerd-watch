import { Button } from '@juninmd/sonido';
import type { SessionOptionDto } from '../api/recommendations.ts';
import type { TrendingTitleDto } from '../api/trending.ts';
import { navigate } from '../app/router.ts';
import { formatSessionMinutes } from '../session/session-model.ts';
import { PosterCard } from '../ui/poster-card.tsx';
import { Rail } from '../ui/rail.tsx';
import { libraryItemPath } from '../ui/title-link.ts';
import { trendingKey, trendingPath } from './trending-model.ts';

/** Filmes de até 1h30 da própria lista, com a duração na capa. */
export function ShortFilmsRail({ films }: { films: readonly SessionOptionDto[] }) {
  return (
    <Rail
      title="Para ver em menos de 1h30"
      hint="filmes curtos da sua lista"
      action={
        <Button variant="link" size="sm" href="#/sessao">
          Tenho outro tempo
        </Button>
      }
    >
      {films.map((f) => (
        <PosterCard
          key={f.titleId}
          bare
          title={f.title}
          posterUrl={f.posterUrl}
          badge={formatSessionMinutes(f.runtimeMinutes ?? 0)}
          onClick={() => navigate(libraryItemPath({ titleId: f.titleId, title: f }))}
        />
      ))}
    </Rail>
  );
}

/** Os dez em alta, com o número da posição ao lado da capa. */
export function TrendingRail({ title, items }: { title: string; items: readonly TrendingTitleDto[] }) {
  return (
    <Rail title={title} shape="ranked">
      {items.map((t, i) => (
        <PosterCard key={trendingKey(t)} bare rank={i + 1} title={t.title} posterUrl={t.posterUrl} meta={t.year ?? undefined} onClick={() => navigate(trendingPath(t))} />
      ))}
    </Rail>
  );
}
