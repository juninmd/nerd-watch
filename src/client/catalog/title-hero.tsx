import { Artwork, Button, Hero } from '@juninmd/sonido';
import { type CSSProperties, type ReactNode, useEffect, useState } from 'react';
import { setAmbient } from '../app/ambient.ts';
import { posterCssUrl } from '../ui/poster-css.ts';

export interface TitleHeroProps {
  title: string;
  posterUrl: string | null;
  /** Imagem larga da série (TMDB, TVmaze, AniList); sem ela, o pôster desfocado faz o fundo. */
  backdropUrl?: string | null;
  subtitle?: string | null;
  /** Itens da linha de metadados (tipo, ano, nota…); vazios são omitidos. */
  meta: ReactNode[];
  /** Gêneros em texto corrido (\"Comédia · Aventura\"), sem pílulas. */
  genres?: string[];
  overview: string | null;
  /** Linha extra sob a sinopse (ex.: próximo episódio do AniList). */
  note?: ReactNode;
  actions?: ReactNode;
}

/** Leva a seção alvo ao centro da tela e põe o foco nela; respeita "reduzir movimento". */
export const jumpTo = (target: HTMLElement | null | undefined): void => {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  target?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'center' });
  target?.focus({ preventScroll: true });
};

/** Sinopse acima disso começa recolhida em 5 linhas: a do Archive passa de 2 mil caracteres e era cortada no meio. */
export const LONG_OVERVIEW = 420;

/** Hero das fichas: o Hero recolhível do Sonido, grudado logo abaixo da barra superior (também sticky). */
const topbarHeight = (): number => document.querySelector<HTMLElement>('.topbar')?.offsetHeight ?? 0;

export function TitleHero({
  title,
  posterUrl,
  backdropUrl,
  subtitle,
  meta,
  genres,
  overview,
  note,
  actions,
}: TitleHeroProps) {
  const [open, setOpen] = useState(false);
  const text = overview || 'Sem sinopse disponível.';
  const long = text.length > LONG_OVERVIEW;
  const art = backdropUrl ?? posterUrl;
  useEffect(() => {
    setAmbient(art);
    return () => setAmbient(null);
  }, [art]);
  return (
    <div className="title-hero-shell" style={art ? ({ '--title-hero-art': posterCssUrl(art) } as CSSProperties) : undefined}>
      <Hero
        className={`title-hero${backdropUrl ? '' : ' is-poster-bg'}`}
        collapsible
        stickyOffset={topbarHeight}
        title={title}
        backdrop={art ?? undefined}
        poster={<Artwork title={title} src={posterUrl ?? undefined} ratio="poster" />}
        meta={meta.filter(Boolean).map((m, i) => (
          <span key={i}>{m}</span>
        ))}
        actions={actions}
      >
        {subtitle && <p className="view-subtitle hero-subtitle">{subtitle}</p>}
        {genres && genres.length > 0 && <p className="title-genres">{genres.join(' · ')}</p>}
        <p className={`hero-overview${long && !open ? ' is-clamped' : ''}`}>{text}</p>
        {long && (
          <Button variant="link" size="sm" className="hero-overview-more" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Ler menos' : 'Ler mais'}
          </Button>
        )}
        {note}
      </Hero>
    </div>
  );
}
