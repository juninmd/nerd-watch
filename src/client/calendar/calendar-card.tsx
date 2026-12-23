import { Artwork, Button, Stack } from '@juninmd/sonido';
import { type ReactNode, useEffect, useRef } from 'react';
import type { CalendarInfoDto } from '../api/index.ts';
import { releaseIn } from '../home/home-status.ts';
import { Billboard } from '../ui/billboard.tsx';
import { localIsoDate } from '../ui/time-format.ts';
import { loadInfo } from './calendar-info.ts';
import {
  type AgendaEntry,
  dayLabel,
  episodeLine,
  ORIGIN_LABEL,
  originOf,
  ratingText,
  whereLabel,
} from './calendar-model.ts';

/** Link externo: sempre em nova aba e sem `opener`/referrer (a URL vem de fonte de terceiros). */
export function ExtLink({ href, children }: { href: string; children: string }) {
  return (
    <Button variant="ghost" size="sm" href={href} target="_blank" rel="noopener noreferrer">
      {children}
    </Button>
  );
}

/** Origem, onde assistir e nota em uma linha de texto; `children` (spans) entra no fim: contagem regressiva, gêneros. */
export function CalendarBadges({
  entry,
  info,
  children,
}: {
  entry: AgendaEntry;
  info: CalendarInfoDto | null;
  children?: ReactNode;
}) {
  const origin = originOf(entry, info);
  const where = whereLabel(info);
  return (
    <Stack as="p" direction="row" gap="sm" wrap>
      <span>{ORIGIN_LABEL[origin]}</span>
      {info && where && <span>{where}</span>}
      {info?.rating ? <span title="Nota">★ {ratingText(info.rating)}</span> : null}
      {children}
    </Stack>
  );
}

export interface CalendarCardProps {
  entry: AgendaEntry;
  /** Nulo = ficha ainda não carregada: o cartão mostra o que já sabe e pede a ficha ao entrar na tela. */
  info: CalendarInfoDto | null;
  onInfo: (entry: AgendaEntry, info: CalendarInfoDto) => void;
  onOpen: (entry: AgendaEntry) => void;
}

/** Cartão da Agenda: o botão do título cobre o cartão inteiro; trailer, links e onde assistir ficam no detalhe. */
export function CalendarCard({ entry, info, onInfo, onOpen }: CalendarCardProps) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (info || !el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (hits) => {
        if (!hits.some((h) => h.isIntersecting)) return;
        io.disconnect();
        void loadInfo(entry).then((loaded) => loaded && onInfo(entry, loaded));
      },
      { rootMargin: '200px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [info, entry, onInfo]);

  // "hoje", "amanhã" ou "em N dias"; some depois da data, para não poluir o que já saiu.
  const when = releaseIn(entry.date, localIsoDate(new Date()));
  const facts = [ORIGIN_LABEL[originOf(entry, info)], whereLabel(info), info?.rating ? `★ ${ratingText(info.rating)}` : null, info?.genres.slice(0, 2).join(', ')];
  return (
    <article ref={ref} className="agenda-card">
      <Artwork title={entry.titleName} src={entry.posterUrl ?? undefined} ratio="poster" decorative />
      <div className="agenda-card__body">
        {when && <p className="agenda-card__when">{when}</p>}
        <h3>
          <button type="button" className="agenda-card__open" aria-label={`${entry.titleName}: ver detalhes`} onClick={() => onOpen(entry)}>
            {entry.titleName}
          </button>
        </h3>
        <p>{episodeLine(entry)}</p>
        <p className="facts">
          {facts.filter(Boolean).map((fact) => (
            <span key={fact}>{fact}</span>
          ))}
        </p>
        {info?.synopsis && <p className="agenda-card__synopsis">{info.synopsis}</p>}
      </div>
    </article>
  );
}

/** Destaque: o primeiro item da lista com capa larga. */
export function CalendarSpotlight({ entry, info, onOpen }: { entry: AgendaEntry; info: CalendarInfoDto; onOpen: () => void }) {
  return (
    <Billboard
      title={entry.titleName}
      titleAs="h2"
      backdropUrl={info.backdropUrl}
      kicker={dayLabel(entry.date, false)}
      facts={[ORIGIN_LABEL[info.origin], episodeLine(entry), whereLabel(info)]}
      synopsis={info.synopsis}
      actions={
        <Button variant="primary" size="lg" onClick={onOpen}>
          Ver detalhes
        </Button>
      }
    />
  );
}
