/** Destaque de tela: a arte larga à direita, texto e ações à esquerda. Início e todas as fichas usam este. */
import { Artwork } from '@juninmd/sonido';
import { type ReactNode, useState } from 'react';
import { mediaUrl } from '../platform/tauri.ts';
import { TitleLogo, type TitleLogoImage } from './title-logo.tsx';

export interface BillboardProps {
  title: string;
  titleAs?: 'h1' | 'h2';
  /** Logo do título: entra grande, com o nome menor logo abaixo. */
  logo?: TitleLogoImage | null;
  /** Imagem larga; sem ela o fundo é a cor do pôster e ele aparece ao lado do texto. */
  backdropUrl?: string | null;
  posterUrl?: string | null;
  /** Linha em destaque acima do título. */
  kicker?: ReactNode;
  /** Tipo, ano, nota, gêneros… em uma linha; os vazios são omitidos. */
  facts?: readonly ReactNode[];
  synopsis?: string | null;
  progress?: { value: number; label: string } | null;
  /** Linha extra sob a sinopse (aviso, próximo episódio). */
  note?: ReactNode;
  actions?: ReactNode;
}

/** Títulos acima disso usam corpo menor, para não passar de três linhas. */
const LONG_TITLE = 24;
/** Sinopse acima disso não cabe em três linhas: ganha "Ler mais". */
export const LONG_SYNOPSIS = 220;

/** Imagem do fundo. `soft` = só há pôster: vira cor, porque esticado ele aparece cortado e borrado. */
export function BillboardImage({
  src,
  soft,
  active = true,
  priority = false,
}: {
  src: string;
  soft: boolean;
  active?: boolean;
  /** Capa principal da tela: entra primeiro e nunca fica em lazy. */
  priority?: boolean;
}) {
  return (
    <img
      src={mediaUrl(src)}
      alt=""
      width={1280}
      height={720}
      decoding="async"
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'low'}
      data-active={active || undefined}
      data-soft={soft || undefined}
    />
  );
}

export function BillboardCopy({ title, titleAs: Title = 'h1', logo, kicker, facts, synopsis, progress, note, actions }: Omit<BillboardProps, 'backdropUrl' | 'posterUrl'>) {
  const [open, setOpen] = useState(false);
  const line = facts?.filter(Boolean) ?? [];
  const long = (synopsis?.length ?? 0) > LONG_SYNOPSIS;
  return (
    <div className="billboard__copy">
      {kicker && <p className="billboard__kicker">{kicker}</p>}
      {logo && <TitleLogo logo={logo} />}
      <Title className="billboard__title" data-logo={logo ? true : undefined} data-long={title.length > LONG_TITLE || undefined}>
        {title}
      </Title>
      {line.length > 0 && (
        <p className="facts">
          {line.map((fact, i) => (
            <span key={i}>{fact}</span>
          ))}
        </p>
      )}
      {progress && (
        <p className="billboard__progress">
          <span aria-hidden="true">
            <i style={{ inlineSize: `${Math.round(progress.value * 100)}%` }} />
          </span>
          <span>{progress.label}</span>
        </p>
      )}
      {synopsis && (
        <p className="billboard__synopsis" data-open={open || undefined}>
          {synopsis}
        </p>
      )}
      {long && (
        <button type="button" className="billboard__more" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Ler menos' : 'Ler mais'}
        </button>
      )}
      {note}
      {actions && <div className="billboard__actions">{actions}</div>}
    </div>
  );
}

export function Billboard({ backdropUrl, posterUrl, ...copy }: BillboardProps) {
  const art = backdropUrl ?? posterUrl ?? null;
  return (
    <section className="billboard" data-art={backdropUrl ? 'wide' : posterUrl ? 'poster' : 'none'} data-inset={copy.titleAs === 'h2' || undefined}>
      <div className="billboard__art" aria-hidden="true">
        {art && <BillboardImage src={art} soft={!backdropUrl} priority />}
      </div>
      <div className="billboard__main">
        {!backdropUrl && posterUrl && (
          <div className="billboard__poster">
            <Artwork title={copy.title} src={mediaUrl(posterUrl)} ratio="poster" decorative />
          </div>
        )}
        <BillboardCopy {...copy} />
      </div>
    </section>
  );
}
