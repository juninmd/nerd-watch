import { Artwork, Badge, Button, Grid, KeyValueList, Section, Stack, Text } from '@juninmd/sonido';
import { useState } from 'react';
import type { TvmazeCrewMember, TvmazeEpisodeMeta, TvmazeImage, TvmazeMoreDto, TvmazePerson } from '../api/index.ts';
import { SideCard } from './side-card.tsx';
import {
  CREW_PREVIEW,
  channelKind,
  episodeCodeOf,
  externalLinks,
  factsOf,
  groupCrew,
  showAgenda,
  stampLabel,
} from './tvmaze-view.ts';

/** Seções extras da ficha TVmaze (equipe, galeria, agenda, ficha técnica…). As regras ficam em `tvmaze-view.ts`. */

const personHref = (id: number): string => `#/person/tvmaze/${id}`;
const MAX_IMAGES = 18;
const IMAGE_TYPE_LABEL: Record<string, string> = {
  poster: 'pôsteres',
  banner: 'banners',
  background: 'fundos',
  typography: 'logotipos',
  other: 'outras',
};

export function PersonCard({
  person,
  line1,
  line2,
}: {
  person: TvmazePerson;
  line1: string | null;
  line2: string | null;
}) {
  return (
    <a href={personHref(person.id)} aria-label={person.name}>
      <Stack gap="xs">
        <Artwork title={person.name} src={person.imageUrl ?? undefined} ratio="poster" decorative />
        <Text weight="strong" size="sm">
          {person.name}
        </Text>
        {line1 && (
          <Text tone="faint" size="sm">
            {line1}
          </Text>
        )}
        {line2 && (
          <Text tone="dim" size="sm">
            {line2}
          </Text>
        )}
      </Stack>
    </a>
  );
}

export function Crew({ crew }: { crew: TvmazeCrewMember[] }) {
  const [all, setAll] = useState(false);
  const groups = groupCrew(crew);
  if (groups.length === 0) return null;
  const shown = all ? groups : groups.slice(0, CREW_PREVIEW);
  return (
    <Section title="Equipe" spacing="lg">
      <Stack gap="md">
        {shown.map((g) => (
          <Stack gap="xs" key={g.role}>
            <Text as="h3" tone="dim" size="sm" weight="strong">
              {g.role}
            </Text>
            <Stack direction="row" gap="sm" wrap>
              {g.people.map((p) => (
                <Button variant="secondary" size="sm" href={personHref(p.id)} key={p.id}>
                  {p.name}
                </Button>
              ))}
            </Stack>
          </Stack>
        ))}
      </Stack>
      {groups.length > CREW_PREVIEW && (
        <Button variant="ghost" size="sm" aria-expanded={all} onClick={() => setAll(!all)}>
          {all ? 'Mostrar menos' : `Ver equipe completa (+${groups.length - CREW_PREVIEW} funções)`}
        </Button>
      )}
    </Section>
  );
}

/** Galeria por tipo: miniatura abre a imagem original em outra aba. */
export function Gallery({ images }: { images: TvmazeImage[] }) {
  if (images.length === 0) return null;
  return (
    <Section title="Galeria" spacing="lg">
      <Grid min="150px" gap="md">
        {images.slice(0, MAX_IMAGES).map((i) => (
          <a
            href={i.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${IMAGE_TYPE_LABEL[i.type] ?? i.type}: abrir imagem original`}
            key={i.url}
          >
            <Artwork title={IMAGE_TYPE_LABEL[i.type] ?? i.type} src={i.thumbUrl} ratio="wide" decorative />
          </a>
        ))}
      </Grid>
    </Section>
  );
}

function EpisodeLine({ label, e }: { label: string; e: TvmazeEpisodeMeta | null }) {
  if (!e) return null;
  return (
    <Stack gap="xs">
      <Text tone="accent" size="sm">
        {label}
      </Text>
      <Text weight="strong">
        {episodeCodeOf(e)} · {e.name}
      </Text>
      <Text tone="dim" size="sm">
        {stampLabel(e)}
        {e.rating ? ` · ★ ${e.rating.toFixed(1)}` : ''}
      </Text>
    </Stack>
  );
}

export function Agenda({ more }: { more: TvmazeMoreDto }) {
  if (!showAgenda(more)) return null;
  const empty = !more.nextEpisode && !more.previousEpisode;
  return (
    <SideCard title="Agenda">
      <EpisodeLine label="Próximo episódio" e={more.nextEpisode} />
      <EpisodeLine label="Último episódio" e={more.previousEpisode} />
      {empty && <Text tone="dim">Sem próximo episódio anunciado</Text>}
    </SideCard>
  );
}

export function Channels({ more }: { more: TvmazeMoreDto }) {
  if (more.channels.length === 0) return null;
  return (
    <SideCard title="Onde assistir">
      <Stack direction="row" gap="sm" wrap>
        {more.channels.map((c) => {
          const label = (
            <>
              {c.name}
              {c.country && <Text as="span" tone="dim">
                ({c.country})
              </Text>} · {channelKind(c)}
            </>
          );
          return c.url ? (
            <Button variant="secondary" size="sm" href={c.url} target="_blank" rel="noopener noreferrer" key={c.name}>
              {label}
            </Button>
          ) : (
            <Badge key={c.name}>{label}</Badge>
          );
        })}
      </Stack>
    </SideCard>
  );
}

export function Facts({ more }: { more: TvmazeMoreDto }) {
  const rows = factsOf(more);
  if (rows.length === 0) return null;
  return (
    <SideCard title="Ficha técnica">
      <KeyValueList items={rows.map(([label, value]) => ({ label, value }))} />
    </SideCard>
  );
}

export function Akas({ more }: { more: TvmazeMoreDto }) {
  if (more.akas.length === 0) return null;
  return (
    <SideCard title="Títulos alternativos">
      <Stack as="ul" gap="sm">
        {more.akas.map((a) => (
          <Text as="li" size="sm" key={`${a.name}:${a.country ?? ''}`}>
            {a.name}
            {a.country && <Text as="span" tone="dim"> · {a.country}</Text>}
          </Text>
        ))}
      </Stack>
    </SideCard>
  );
}

export function ExternalLinks({ more }: { more: TvmazeMoreDto }) {
  const links = externalLinks(more);
  if (links.length === 0) return null;
  return (
    <Stack direction="row" gap="sm" wrap>
      {links.map(([name, url]) => (
        <Button variant="secondary" size="sm" href={url} target="_blank" rel="noopener noreferrer" key={name}>
          {name}
        </Button>
      ))}
    </Stack>
  );
}
