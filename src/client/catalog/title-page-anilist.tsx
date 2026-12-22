import { Text } from '@juninmd/sonido';
import { type AnilistDetailDto, getAnilistTitle } from '../api/index.ts';
import { pluralize } from '../ui/pluralize.ts';
import { scoreLabel } from '../ui/poster-badges.ts';
import { MyListButton, myListEntry } from './my-list-button.tsx';
import { LinkButton } from './side-card.tsx';
import { TitleError, TitleSkeleton } from './title-error.tsx';
import { TitleScreen } from './title-screen.tsx';
import { TrailerButton } from './trailer-button.tsx';
import { dateLabel } from './tvmaze-view.ts';
import { useLoad } from './use-load.ts';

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

const factsOf = (d: AnilistDetailDto): Array<string | null> => {
  const score = scoreLabel(d.voteAverage);
  return [
    d.format ? (FORMAT_LABEL[d.format] ?? d.format) : d.mediaType === 'movie' ? 'Filme' : 'Anime',
    d.year ? String(d.year) : null,
    score && `★ ${score}`,
    d.status ? (STATUS_LABEL[d.status] ?? d.status.toLowerCase()) : null,
    d.episodes ? pluralize(d.episodes, 'episódio', 'episódios') : null,
  ];
};

/** Ficha de anime do AniList. A fonte só informa o próximo episódio, então não há aba de episódios. */
export function AnilistTitle({ id }: { id: string }) {
  const { data: d, error, retry, reload } = useLoad(() => getAnilistTitle(id), id);
  if (error) return <TitleError onRetry={retry} />;
  if (!d) return <TitleSkeleton />;
  return (
    <TitleScreen
      title={d.title}
      kicker={d.romaji && d.romaji !== d.title ? d.romaji : undefined}
      posterUrl={d.posterUrl}
      backdropUrl={d.bannerUrl}
      facts={factsOf(d)}
      synopsis={d.overview}
      note={
        <Text as="p" tone="dim" size="sm">
          {d.nextEpisode
            ? `Episódio ${d.nextEpisode.episode} em ${dateLabel(d.nextEpisode.airDate)} (horário local). `
            : ''}
          O AniList não informa a lista de episódios.
        </Text>
      }
      actions={
        <>
          <MyListButton titleId={d.titleId} entry={myListEntry(d.library)} onChange={reload} relink={{ source: 'anilist', sourceId: id, title: d.title }} />
          <TrailerButton trailerKey={d.trailerKey} title={d.title} />
          <LinkButton href={d.pageUrl ?? d.attribution.url}>Ver no AniList</LinkButton>
        </>
      }
    />
  );
}
