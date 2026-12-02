import { Artwork, Button, Hero, Text } from '@juninmd/sonido';
import { type CSSProperties, type ReactNode, useState } from 'react';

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

/** Sinopse recolhida em 5 linhas; inline porque o Sonido não tem clamp e a regra antiga morreu com o CSS próprio. */
const CLAMP_5_LINES: CSSProperties = {
  display: '-webkit-box',
  WebkitLineClamp: 5,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
};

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
  return (
    <Hero
      className="nw-detail-hero mb-6 rounded-2xl border-[var(--sn-color-border-soft)] md:min-h-[31rem]"
      data-art={backdropUrl ? 'wide' : posterUrl ? 'poster' : 'none'}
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
      {subtitle && <Text as="p" tone="dim">{subtitle}</Text>}
      {genres && genres.length > 0 && <Text as="p" tone="dim">{genres.join(' · ')}</Text>}
      <Text as="p" style={long && !open ? CLAMP_5_LINES : undefined}>
        {text}
      </Text>
      {long && (
        <Button variant="link" size="sm" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Ler menos' : 'Ler mais'}
        </Button>
      )}
      {note}
    </Hero>
  );
}
