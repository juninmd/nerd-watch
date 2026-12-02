import { Avatar, Button, ProgressBar, ProgressRing, Stack, Text } from '@juninmd/sonido';
import { useState } from 'react';
import type { TvmazeCastMember, TvmazeMoreDto } from '../api/index.ts';

/** Botão de pessoa ou temporada: linha inteira, conteúdo alinhado à esquerda. */
const SIDE_PERSON = 'w-full justify-start';
import { pluralize } from '../ui/pluralize.ts';
import { SideCard } from './side-card.tsx';

/** Cartões novos da lateral da ficha (progresso, elenco compacto, temporadas). A conta fica em funções puras. */

export const CAST_PREVIEW = 6;

/** Porcentagem arredondada, nunca acima de 100%; `null` sem episódios (o cartão some). */
export const progressPct = (watched: number, total: number): number | null =>
  total > 0 ? Math.round((Math.min(watched, total) / total) * 100) : null;

export function ProgressCard({ watched, total, next }: { watched: number; total: number; next: string | null }) {
  const pct = progressPct(watched, total);
  if (pct === null) return null;
  return (
    <SideCard title="Seu progresso">
      <Stack direction="row" gap="lg" align="center">
        <ProgressRing value={pct / 100} size={72} label={`${pct}% visto`}>
          <Text weight="strong" numeric>
            {pct}%
          </Text>
        </ProgressRing>
        <Text tone="dim">
          {watched} de {pluralize(total, 'episódio', 'episódios')}
        </Text>
      </Stack>
      {next && (
        <Text size="sm">
          <strong>Próximo:</strong> {next}
        </Text>
      )}
    </SideCard>
  );
}

const roleOf = (c: TvmazeCastMember): string => c.character?.name ?? (c.self ? 'ele(a) mesmo(a)' : '');

/** Elenco compacto: seis primeiros e "ver todos". Cada pessoa abre o modal com bio e outros trabalhos. */
export function CastCard({ cast, onPerson }: { cast: TvmazeCastMember[]; onPerson: (c: TvmazeCastMember) => void }) {
  const [open, setOpen] = useState(false);
  if (cast.length === 0) return null;
  const extra = cast.length - CAST_PREVIEW;
  const shown = open ? cast : cast.slice(0, CAST_PREVIEW);
  return (
    <SideCard
      title={
        <>
          Elenco <Text as="span" tone="dim" numeric>{cast.length}</Text>
        </>
      }
    >
      <Stack as="ul" gap="xs" id="prem-cast-list">
        {shown.map((c) => {
          const role = roleOf(c);
          return (
            <li key={`${c.person.id}:${role}`}>
              <Button
                variant="ghost"
                size="sm"
                className={SIDE_PERSON}
                aria-label={`${c.person.name}${role ? `, ${role}` : ''}: biografia e outros trabalhos`}
                onClick={() => onPerson(c)}
                iconStart={<Avatar name={c.person.name} src={c.person.imageUrl ?? undefined} size={32} />}
              >
                <Stack as="span" gap="xs" align="start">
                  <Text weight="strong" size="sm">
                    {c.person.name}
                  </Text>
                  {role && (
                    <Text tone="dim" size="sm">
                      {role}
                      {c.voice ? ' (voz)' : ''}
                    </Text>
                  )}
                </Stack>
              </Button>
            </li>
          );
        })}
      </Stack>
      {extra > 0 && (
        <Button
          variant="secondary"
          size="sm"
          aria-expanded={open}
          aria-controls="prem-cast-list"
          onClick={() => setOpen(!open)}
        >
          {open ? 'Mostrar menos' : `Ver elenco completo (+${extra})`}
        </Button>
      )}
    </SideCard>
  );
}

export interface SeasonRow {
  number: number;
  count: number;
  years: string;
  /** Proporção ao maior número de episódios, 0..1. */
  share: number;
}

/** Linhas da linha do tempo: contagem real quando houver; série de temporada única não mostra o cartão. */
export const seasonRows = (m: Pick<TvmazeMoreDto, 'seasons'>, counts: Map<number, number>): SeasonRow[] => {
  const countOf = (s: TvmazeMoreDto['seasons'][number]) => counts.get(s.number) ?? s.episodeOrder ?? 0;
  const rows = m.seasons.filter((s) => s.number > 0 && countOf(s) > 0);
  if (rows.length < 2) return [];
  const max = Math.max(...rows.map(countOf));
  return rows.map((s) => ({
    number: s.number,
    count: countOf(s),
    years: [s.premiereDate?.slice(0, 4), s.endDate?.slice(2, 4)].filter(Boolean).join('–'),
    share: countOf(s) / max,
  }));
};

/** Linha do tempo das temporadas: barra proporcional ao maior número de episódios; clique leva à aba. */
export function SeasonsCard({ rows, onJump }: { rows: SeasonRow[]; onJump: (season: number) => void }) {
  if (rows.length === 0) return null;
  return (
    <SideCard title="Temporadas">
      <Stack as="ol" gap="xs">
        {rows.map((s) => (
          <li key={s.number}>
            <Button
              variant="ghost"
              size="sm"
              className={SIDE_PERSON}
              aria-label={`Ir para a temporada ${s.number}`}
              onClick={() => onJump(s.number)}
            >
              <Text numeric weight="strong">
                T{s.number}
              </Text>
              <ProgressBar className="min-w-0 flex-auto" value={s.share} label={`${s.count} episódios`} size="sm" />
              <Text tone="dim" size="sm" numeric>
                {s.count} ep{s.years ? ` · ${s.years}` : ''}
              </Text>
            </Button>
          </li>
        ))}
      </Stack>
    </SideCard>
  );
}
