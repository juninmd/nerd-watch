import type { ArchiveMovieDto } from '../api/index.ts';
import { watchPath } from '../channels/telegram-items.ts';
import { playPath } from '../player/episode-play-model.ts';
import type { ResumeMeta } from '../player/playback-store.ts';
import { libraryItemPath, titlePath } from '../ui/title-link.ts';
import type { HeroSlide } from './home-hero.ts';
import { type TrailerRef, trailerRef } from './trailer-preview.ts';

/** Quantos títulos o palco projeta: mais que isso vira prateleira comprida demais para escolher de relance. */
export const STAGE_MAX = 10;

export interface StageItem {
  key: string;
  title: string;
  /** Linha âmbar acima do título: novidade, episódio ou "domínio público". */
  kicker: string;
  year: string | null;
  /** Sinopse curta; vazia quando a fonte não tem. */
  logline: string;
  /** Arte larga do fundo; sem ela, o pôster desfocado faz o papel. */
  backdrop: string | null;
  poster: string | null;
  play: { label: string; path: string };
  /** Ficha separada só quando o botão principal já toca (senão os dois iriam ao mesmo lugar). */
  details: string | null;
  /** Título com trailer no catálogo (TMDB); a prévia só roda para quem tem. */
  trailer: TrailerRef | null;
}

/**
 * Palco da home sem DOM: o que está em andamento vem primeiro (é o "continuar"); sem nada em andamento,
 * o acervo de domínio público ocupa a tela, porque um palco vazio não convida a nada.
 */
export const stageItems = (slides: readonly HeroSlide[], archive: readonly ArchiveMovieDto[]): StageItem[] =>
  slides.length > 0 ? slides.slice(0, STAGE_MAX).map(fromSlide) : archive.slice(0, STAGE_MAX).map(fromArchive);

const fromSlide = ({ item, meta, highlight, next }: HeroSlide): StageItem => {
  const { source, sourceId } = item.title;
  const playable = next !== undefined && /^[1-9]\d{0,9}$/.test(sourceId) && (source === 'tmdb' || source === 'tvmaze');
  const details = libraryItemPath(item);
  return {
    key: item.titleId,
    title: item.title.title,
    kicker: highlight ?? meta,
    year: item.title.releaseDate?.slice(0, 4) ?? null,
    // A biblioteca não guarda sinopse: o palco de quem está assistindo fala do episódio, não do enredo.
    logline: '',
    backdrop: item.title.backdropUrl ?? item.title.posterUrl,
    poster: item.title.posterUrl,
    play:
      playable && next
        ? { label: 'Continuar', path: playPath(source as 'tmdb' | 'tvmaze', sourceId, next.season, next.episode) }
        : { label: source === 'archive' || source === 'manual' ? 'Assistir' : 'Ver fontes', path: details },
    details: playable ? details : null,
    trailer: trailerRef(source, item.title.mediaType, sourceId),
  };
};

const fromArchive = (m: ArchiveMovieDto): StageItem => ({
  key: m.identifier,
  title: m.title,
  kicker: 'Domínio público',
  year: m.year,
  logline: m.overview,
  backdrop: m.thumbnailUrl || null,
  poster: m.thumbnailUrl || null,
  play: { label: 'Assistir', path: titlePath('archive', '_', m.identifier) },
  details: null,
  trailer: null,
});

/** Posição na prateleira com zeros à esquerda, como numeração de rolo ("03/10"). */
export const shelfCounter = (index: number, count: number): string => {
  const width = Math.max(2, String(count).length);
  return `${String(index + 1).padStart(width, '0')}/${String(count).padStart(width, '0')}`;
};

export interface StageResume {
  title: string;
  subtitle: string;
  poster: string | null;
  /** 0–1; sem duração conhecida fica `null` e a barra não aparece (barra falsa é pior que nenhuma). */
  fraction: number | null;
  path: string;
}

interface ResumeEntry {
  meta: ResumeMeta;
  position: { duration?: number | null };
  resumeAt: number;
}

/** O vídeo largado mais recente deste navegador vira o cartão "Continuar de onde parou". */
export const stageResume = (entries: readonly ResumeEntry[]): StageResume | null => {
  const entry = entries[0];
  if (!entry) return null;
  const { meta, position, resumeAt } = entry;
  const total = position.duration && position.duration > 0 ? position.duration : null;
  return {
    title: meta.title?.trim() || 'Vídeo sem título',
    subtitle: meta.subtitle,
    poster: meta.poster,
    fraction: total ? Math.max(0, Math.min(1, resumeAt / total)) : null,
    path: meta.route ?? watchPath(meta.channelId, meta.messageId),
  };
};
