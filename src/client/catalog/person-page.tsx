import { Artwork, Card, EmptyState, Hero, Section, Skeleton, Stack, Text } from '@juninmd/sonido';
import { getTvmazePerson, type TvmazePersonDto } from '../api/index.ts';
import { usePageTitle } from '../app/use-page-title.ts';
import { BackLink } from '../ui/back.tsx';
import { pluralize } from '../ui/pluralize.ts';
import { titlePath } from '../ui/title-link.ts';
import { groupCredits, personFacts } from './person-facts.ts';
import { LinkButton } from './side-card.tsx';
import { TitleError } from './title-error.tsx';
import { useLoad } from './use-load.ts';

function Credits({ heading, credits }: { heading: string; credits: TvmazePersonDto['cast'] }) {
  if (credits.length === 0) return null;
  const byShow = groupCredits(credits);
  return (
    <Section
      title={
        <>
          {heading} <Text as="span" tone="dim" size="sm">· {pluralize(byShow.length, 'série', 'séries')}</Text>
        </>
      }
    >
      <Stack as="ul" gap="sm">
        {byShow.map((e) => (
          <Card as="li" key={e.showId} padding="sm">
            <a href={`#${titlePath('tvmaze', 'tv', String(e.showId))}`}>
              <Stack gap="xs">
                <Text weight="strong">{e.name}</Text>
                {e.roles.length > 0 && <Text tone="dim" size="sm">{e.roles.join(', ')}</Text>}
              </Stack>
            </a>
          </Card>
        ))}
      </Stack>
    </Section>
  );
}

/** Página de uma pessoa da TVmaze: foto, dados e créditos de elenco e equipe (cada série leva à ficha dela). */
export function TvmazePersonPage({ id }: { id: string }) {
  const { data: p, error, retry } = useLoad(() => getTvmazePerson(id), id);
  usePageTitle(p?.name);
  if (error) return <TitleError onRetry={retry} />;
  if (!p) return <Skeleton media rows={4} label="Carregando pessoa…" />;
  const facts = personFacts(p);
  return (
    <>
      <BackLink href="#/search" label="Voltar" useHistory />
      <Hero
        title={p.name}
        poster={<Artwork title={p.name} src={p.imageUrl ?? undefined} ratio="poster" />}
        meta={facts.join(' · ') || 'sem dados pessoais na TVmaze'}
        actions={p.pageUrl ? <LinkButton href={p.pageUrl}>Ver na TVmaze</LinkButton> : undefined}
      />
      <Credits heading="Atuação" credits={p.cast} />
      <Credits heading="Equipe" credits={p.crew} />
      {p.cast.length + p.crew.length === 0 && <EmptyState title="Sem créditos listados" />}
      <Text as="p" tone="dim" size="sm">
        Dados:{' '}
        <a href={p.attribution.url} target="_blank" rel="noopener noreferrer">
          TVmaze
        </a>
        , licença {p.attribution.license ?? 'CC BY-SA'}.
      </Text>
    </>
  );
}
