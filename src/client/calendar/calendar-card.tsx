import { Artwork, Button, Card, Hero, Stack, Text } from '@juninmd/sonido';
import { type ReactNode, useEffect, useRef } from 'react';
import type { CalendarInfoDto } from '../api/index.ts';
import { releaseIn } from '../home/home-status.ts';
import { Icon } from '../ui/icon.tsx';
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

/** Cartão rico da Agenda. O cartão não vira botão (há links dentro); o teclado entra pelo botão do título. */
export function CalendarCard({ entry, info, onInfo, onOpen }: CalendarCardProps) {
  const ref = useRef<HTMLDivElement>(null);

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
  return (
    // O ref é do wrapper: o Card do Sonido não repassa ref. O clique do cartão é atalho de mouse; o teclado usa o botão do título.
    <div ref={ref}>
      <Card
        as="article"
        interactive
        padding="sm"
        onClick={(ev) => {
          if (!(ev.target as HTMLElement).closest('a, button')) onOpen(entry);
        }}
      >
        <Stack direction="row" gap="md" align="start">
          <Artwork title={entry.titleName} src={entry.posterUrl ?? undefined} ratio="poster" />
          <Stack gap="sm">
            <CalendarBadges entry={entry} info={info}>
              {when && <Text as="span" tone="accent">{when}</Text>}
            </CalendarBadges>
            <Text as="h3" weight="strong">
              <Button variant="link" aria-label={`${entry.titleName}: ver detalhes`} onClick={() => onOpen(entry)}>
                {entry.titleName}
              </Button>
            </Text>
            <Text size="sm" tone="dim">
              {episodeLine(entry)}
            </Text>
            {info && info.genres.length > 0 && (
              <Text size="sm" tone="faint">
                {info.genres.slice(0, 3).join(' · ')}
              </Text>
            )}
            {info?.synopsis && (
              <Text as="p" size="sm" tone="dim">
                {info.synopsis}
              </Text>
            )}
            <Stack direction="row" gap="sm" align="center">
              {info?.trailerKey ? (
                <Button variant="ghost" size="sm" iconStart={<Icon name="play" size="sm" />} onClick={() => onOpen(entry)}>
                  Trailer
                </Button>
              ) : info ? (
                <ExtLink href={info.trailerSearchUrl}>Buscar trailer</ExtLink>
              ) : null}
              {info?.pageUrl && <ExtLink href={info.pageUrl}>Página</ExtLink>}
            </Stack>
          </Stack>
        </Stack>
      </Card>
    </div>
  );
}

/** Destaque: o primeiro item da lista com capa larga. */
export function CalendarSpotlight({
  entry,
  info,
  onOpen,
}: {
  entry: AgendaEntry;
  info: CalendarInfoDto;
  onOpen: () => void;
}) {
  const where = whereLabel(info);
  return (
    <section aria-label="Em destaque">
      <Hero
        title={entry.titleName}
        titleAs="h2"
        backdrop={info.backdropUrl ?? undefined}
        meta={
          <>
            {ORIGIN_LABEL[info.origin]} · {episodeLine(entry)} · {dayLabel(entry.date, false)}
            {where ? ` · ${where}` : ''}
            {info.synopsis && (
              <Text as="p" size="sm" tone="dim">
                {info.synopsis}
              </Text>
            )}
          </>
        }
        actions={
          <Button variant="primary" size="sm" onClick={onOpen}>
            Ver detalhes
          </Button>
        }
      />
    </section>
  );
}
