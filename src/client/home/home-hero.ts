import type { LibraryItemDto } from '../api/index.ts';
import { episodeLabel } from '../../shared/episode-label.ts';

export interface EpisodeRef {
  season: number;
  episode: number;
}

/**
 * Episódio de uma série em andamento, no mesmo sentido do botão "Continuar T1 E4" da ficha: com o próximo
 * episódio conhecido (fila de próximos), mostra ele; sem isso, diz onde a pessoa parou. Sem DOM.
 */
export const progressLabel = (item: LibraryItemDto, next?: EpisodeRef): string | undefined => {
  if (next) return episodeLabel(next.season, next.episode);
  const { currentSeason: season, currentEpisode: episode } = item;
  return season !== null && episode !== null ? `parou ${season === 0 ? 'no' : 'em'} ${episodeLabel(season, episode)}` : undefined;
};

/** Quantos títulos em andamento o destaque oferece para escolher. */
export const HERO_MAX = 5;

export interface HeroSlide {
  item: LibraryItemDto;
  /** Novidade do título ("3 episódios novos"); sem episódio novo, nada: posição na fila não é informação. */
  highlight?: string;
  /** Próximo episódio da fila: o botão "Continuar" pode ir direto a ele em vez de abrir a ficha. */
  next?: EpisodeRef;
}

/**
 * Slides do destaque: quem tem episódio novo vem antes (é a novidade), depois a ordem de atividade (o que a pessoa
 * largou por último). O primeiro continua sendo o "Continuar" de antes quando nada é novo.
 */
export const heroSlides = (
  watching: LibraryItemDto[],
  newEpisodes: ReadonlyMap<string, number> = new Map(),
  nextEpisode: ReadonlyMap<string, EpisodeRef> = new Map(),
): HeroSlide[] => {
  const ranked = watching.map((item, rank) => ({ item, rank, fresh: newEpisodes.get(item.titleId) ?? 0 }));
  ranked.sort((a, b) => Number(b.fresh > 0) - Number(a.fresh > 0) || a.rank - b.rank);
  return ranked.slice(0, HERO_MAX).map(({ item, fresh }) => ({
    item,
    next: nextEpisode.get(item.titleId),
    highlight: fresh > 0 ? (fresh === 1 ? '1 episódio novo' : `${fresh} episódios novos`) : undefined,
  }));
};

interface UpNextLike {
  titleId: string;
  newEpisodes: number;
  seasonNumber: number;
  episodeNumber: number;
}

/** Índices por título da fila de próximos: quantos episódios são novos e qual é o próximo. */
export const upNextIndex = (upNext: readonly UpNextLike[]) => ({
  fresh: new Map(upNext.map((u) => [u.titleId, u.newEpisodes])),
  next: new Map<string, EpisodeRef>(upNext.map((u) => [u.titleId, { season: u.seasonNumber, episode: u.episodeNumber }])),
});
