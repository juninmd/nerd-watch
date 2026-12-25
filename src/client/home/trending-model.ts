import type { AddToLibraryInput } from '../api/library.ts';
import type { TrendingDto, TrendingTitleDto } from '../api/trending.ts';
import { titlePath } from '../ui/title-link.ts';

/** "Em alta" sem DOM: para onde cada título leva, como entra na lista e o que os rótulos podem afirmar. */

export const trendingKey = (t: TrendingTitleDto): string => `${t.mediaType}:${t.logo.id}`;

/** Sem ficha no app (filme sem chave TMDB), a busca é o caminho: ela pergunta a todas as fontes e addons. */
export const trendingPath = (t: TrendingTitleDto): string =>
  t.ref ? titlePath(t.ref.source, t.mediaType, t.ref.id) : `/search?q=${encodeURIComponent(t.title)}`;

/** Corpo para entrar em "quero ver"; `null` quando a biblioteca não tem como guardar o título. */
export const trendingToLibrary = (t: TrendingTitleDto): AddToLibraryInput | null =>
  t.ref && {
    source: t.ref.source,
    sourceId: t.ref.id,
    mediaType: t.mediaType,
    title: t.title,
    overview: t.overview ?? undefined,
    posterPath: t.stored.posterPath,
    backdropPath: t.stored.backdropPath,
    releaseDate: t.releaseDate,
    voteAverage: t.rating,
    watchStatus: 'want',
  };

/** Só a TMDB publica ranking semanal: com os populares do Cinemeta o texto não promete período. */
export const trendingLabels = (period: TrendingDto['period']) =>
  period === 'week'
    ? { kicker: 'Em alta esta semana', movies: 'Top 10 filmes da semana', shows: 'Top 10 séries da semana' }
    : { kicker: 'Em alta', movies: 'Top 10 filmes', shows: 'Top 10 séries' };

/** Séries e filmes alternados, para o destaque não mostrar um tipo só. */
export const interleave = (a: readonly TrendingTitleDto[], b: readonly TrendingTitleDto[]): TrendingTitleDto[] =>
  Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]]).flat().filter((t): t is TrendingTitleDto => t !== undefined);
