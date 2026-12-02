import type { LibraryItemDto } from '../api/index.ts';

export interface EpisodeRef {
  season: number;
  episode: number;
}

/**
 * Episódio de uma série em andamento, no mesmo sentido do botão "Continuar T1 E4" da ficha: com o próximo
 * episódio conhecido (fila de próximos), mostra ele; sem isso, diz onde a pessoa parou. Sem DOM.
 */
export const progressLabel = (item: LibraryItemDto, next?: EpisodeRef): string | undefined => {
  if (next) return `T${next.season} · Ep ${next.episode}`;
  const { currentSeason: season, currentEpisode: episode } = item;
  return season && episode ? `parou em T${season} · Ep ${episode}` : undefined;
};

/** Texto do destaque "Continuar": o próximo episódio ("Continuar · T2 · Ep 8"); sem episódio, o tipo. */
export const heroMeta = (item: LibraryItemDto, next?: EpisodeRef): string => {
  if (next) return `Continuar · T${next.season} · Ep ${next.episode}`;
  const where = progressLabel(item);
  if (where) return `Continuar · ${where}`;
  return item.title.mediaType === 'tv' ? 'Continuar · Série' : 'Continuar · Filme';
};

/** Quantos títulos o destaque gira (stream-goat usa os primeiros do 1º catálogo). */
export const HERO_MAX = 5;
/** Tempo de cada slide do destaque, em ms. */
export const HERO_INTERVAL_MS = 9000;

export interface HeroSlide {
  item: LibraryItemDto;
  meta: string;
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
    meta: heroMeta(item, nextEpisode.get(item.titleId)),
    next: nextEpisode.get(item.titleId),
    highlight: fresh > 0 ? (fresh === 1 ? '1 episódio novo' : `${fresh} episódios novos`) : undefined,
  }));
};

/** Próximo slide com volta ao início; lista vazia fica em 0. */
export const nextSlide = (index: number, count: number, dir: 1 | -1 = 1): number => (count ? (index + dir + count) % count : 0);

/** Iniciais do título para o brasão gigante do destaque sem arte (duas primeiras palavras). */
export const heroInitials = (title: string): string =>
  title
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

/**
 * Matiz estável do título (djb2), usada só quando não há arte: o destaque ganha um fundo próprio
 * em vez do degradê padrão repetido. Mesmo título, mesma cor.
 */
export const heroHue = (title: string): number => {
  let hash = 5381;
  for (let i = 0; i < title.length; i++) hash = ((hash << 5) + hash + title.charCodeAt(i)) >>> 0;
  return hash % 360;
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
