import { Button, Grid, Text } from '@juninmd/sonido';
import { useRef } from 'react';
import { type AnilistDetailDto, getAnilistTitle } from '../api/index.ts';
import { RelinkButton } from '../library/relink-dialog.tsx';
import { StatusActions } from '../library/status-actions.tsx';
import { TrailerFrame } from '../player/trailer-embed.tsx';
import { BackLink } from '../ui/back.tsx';
import { pluralize } from '../ui/pluralize.ts';
import { LinkButton, SideCard } from './side-card.tsx';
import { TitleError, TitleSkeleton } from './title-error.tsx';
import { jumpTo, TitleHero } from './title-hero.tsx';
import { useLoad } from './use-load.ts';
import { parseStoredTags } from '../../shared/tags.ts';

const FORMAT_LABEL: Record<string, string> = {
  TV: 'Série',
  TV_SHORT: 'Série curta',
  MOVIE: 'Filme',
  OVA: 'OVA',
  ONA: 'ONA',
  SPECIAL: 'Especial',
  MUSIC: 'Música',
};

const STATUS_LABEL: Record<string, string> = {
  FINISHED: 'concluído',
  RELEASING: 'em exibição',
  NOT_YET_RELEASED: 'ainda não estreou',
  CANCELLED: 'cancelado',
  HIATUS: 'em hiato',
};

const dateLabel = (iso: string): string =>
  new Date(`${iso}T00:00:00`).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });

function NextEpisode({ d }: { d: AnilistDetailDto }) {
  if (!d.nextEpisode) return null;
  return (
    <Text as="p" tone="dim" size="sm">
      Próximo episódio: <strong>{d.nextEpisode.episode}</strong> em {dateLabel(d.nextEpisode.airDate)} (horário local)
    </Text>
  );
}

/** Ficha de anime do AniList. */
export function AnilistTitle({ id }: { id: string }) {
  const { data: d, error, retry, reload } = useLoad(() => getAnilistTitle(id), id);
  const root = useRef<HTMLDivElement>(null);
  if (error) return <TitleError onRetry={retry} />;
  if (!d) return <TitleSkeleton />;
  const format = d.format ? (FORMAT_LABEL[d.format] ?? d.format) : d.mediaType === 'movie' ? 'Filme' : 'Anime';
  const status = d.status ? (STATUS_LABEL[d.status] ?? d.status.toLowerCase()) : null;
  return (
    <div ref={root}>
      <BackLink href="#/library" label="Voltar" useHistory />
      <TitleHero
        title={d.title}
        posterUrl={d.posterUrl}
        backdropUrl={d.bannerUrl}
        subtitle={d.romaji && d.romaji !== d.title ? d.romaji : null}
        meta={[
          format,
          d.year,
          d.voteAverage ? `⭐ ${d.voteAverage.toFixed(1)}` : null,
          status,
          d.episodes ? pluralize(d.episodes, 'episódio', 'episódios') : null,
        ]}
        overview={d.overview}
        note={<NextEpisode d={d} />}
        actions={
          d.trailerKey ? (
            <Button variant="ghost" onClick={() => jumpTo(root.current?.querySelector<HTMLElement>('#trailer'))}>
              Trailer
            </Button>
          ) : undefined
        }
      />
      <Grid min="320px" max={2} gap="xl" className="xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div>
          <TrailerFrame trailerKey={d.trailerKey} />
          {/* Sem este h2 o "Sua lista" (h3) da coluna lateral pularia um nível de título. */}
          <Text as="h2" size="lg" weight="strong">
            Episódios
          </Text>
          <Text as="p" tone="dim">
            Anime com dados do AniList. O AniList informa só o próximo episódio; a lista de episódios não está
            disponível aqui.
          </Text>
        </div>
        <div>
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
                <RelinkButton titleId={d.titleId} current={{ source: 'anilist', sourceId: id }} initialQuery={d.title} />
              </div>
            )}
          </SideCard>
          <SideCard title="Fonte">
            <LinkButton href={d.pageUrl ?? d.attribution.url} block>
              Ver no AniList
            </LinkButton>
          </SideCard>
        </div>
      </Grid>
    </div>
  );
}
