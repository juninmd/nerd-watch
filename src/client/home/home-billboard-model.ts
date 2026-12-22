import type { ArchiveMovieDto } from '../api/index.ts';
import { type LogoRef, logoRef } from '../catalog/use-title-logo.ts';
import { playPath } from '../player/episode-play-model.ts';
import { scoreLabel } from '../ui/poster-badges.ts';
import { libraryItemPath, titlePath } from '../ui/title-link.ts';
import { type HeroSlide, progressLabel } from './home-hero.ts';
import { type TrailerRef, trailerRef } from './trailer-preview.ts';

/** Quantos títulos do acervo o destaque oferece quando não há nada em andamento. */
export const FEATURED_MAX = 6;

export interface FeaturedItem {
  key: string;
  title: string;
  /** Linha acima do título: novidade, episódio ou "Domínio público". */
  kicker: string;
  facts: string[];
  synopsis: string | null;
  backdrop: string | null;
  poster: string | null;
  play: { label: string; path: string };
  /** Ficha separada só quando o botão principal já toca (senão os dois iriam ao mesmo lugar). */
  details: string | null;
  /** De onde pedir o logo; `null` em fonte que não tem. */
  logo: LogoRef | null;
  /** Título com trailer no catálogo (TMDB); a prévia só roda para quem tem. */
  trailer: TrailerRef | null;
}

/**
 * Destaque do Início sem DOM: o que está em andamento vem primeiro (é o "continuar"); sem nada em andamento,
 * o acervo de domínio público ocupa a tela, porque um destaque vazio não convida a nada.
 */
export const featuredItems = (slides: readonly HeroSlide[], archive: readonly ArchiveMovieDto[]): FeaturedItem[] =>
  slides.length > 0 ? slides.map(fromSlide) : archive.slice(0, FEATURED_MAX).map(fromArchive);

const fromSlide = ({ item, highlight, next }: HeroSlide): FeaturedItem => {
  const { source, sourceId, mediaType, releaseDate, voteAverage } = item.title;
  const playable = next !== undefined && /^[1-9]\d{0,9}$/.test(sourceId) && (source === 'tmdb' || source === 'tvmaze');
  const details = libraryItemPath(item);
  const where = progressLabel(item, next);
  const score = scoreLabel(voteAverage);
  return {
    key: item.titleId,
    title: item.title.title,
    kicker: highlight ?? (next ? `Próximo: ${where}` : where ? `Você ${where}` : 'Em andamento'),
    facts: [mediaType === 'tv' ? 'Série' : 'Filme', releaseDate?.slice(0, 4), score && `★ ${score}`].filter((f): f is string => Boolean(f)),
    synopsis: item.title.overview?.trim() || null,
    backdrop: item.title.backdropUrl ?? null,
    poster: item.title.posterUrl,
    play:
      playable && next
        ? { label: 'Continuar', path: playPath(source as 'tmdb' | 'tvmaze', sourceId, next.season, next.episode) }
        : { label: source === 'archive' || source === 'manual' ? 'Assistir' : 'Ver fontes', path: details },
    details: playable ? details : null,
    logo: logoRef(source, sourceId, mediaType),
    trailer: trailerRef(source, mediaType, sourceId),
  };
};

const fromArchive = (m: ArchiveMovieDto): FeaturedItem => ({
  key: m.identifier,
  title: m.title,
  kicker: 'Domínio público',
  facts: [m.year, 'Internet Archive'].filter((f): f is string => Boolean(f)),
  synopsis: m.overview || null,
  // A miniatura do Archive é pequena: ampliada para a tela inteira só mostraria borrão.
  backdrop: null,
  poster: m.thumbnailUrl || null,
  play: { label: 'Assistir', path: titlePath('archive', '_', m.identifier) },
  details: null,
  logo: null,
  trailer: null,
});
