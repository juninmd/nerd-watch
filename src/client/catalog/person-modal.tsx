import { Artwork, Avatar, Dialog, Grid, Skeleton, Stack, Text } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { getTvmazePersonCard, type TvmazePersonCardDto } from '../api/index.ts';
import { openOverlay } from '../ui/overlay.tsx';
import { titlePath } from '../ui/title-link.ts';
import { MODAL_WIDTH } from './modal-width.ts';
import { personFacts } from './person-facts.ts';

export interface PersonModalSeed {
  id: number;
  name: string;
  imageUrl: string | null;
  /** Personagem na série aberta. */
  role: string | null;
  seriesTitle: string;
  /** Série aberta: sai da lista de "outras séries". */
  currentShowId: number | null;
}

type Load = { status: 'loading' } | { status: 'error' } | { status: 'ok'; card: TvmazePersonCardDto };

function Shows({
  card,
  currentShowId,
  onNav,
}: {
  card: TvmazePersonCardDto;
  currentShowId: number | null;
  onNav: () => void;
}) {
  const shows = card.shows.filter((s) => s.showId !== currentShowId);
  if (shows.length === 0) return <Text tone="dim">Sem outras séries listadas na TVmaze.</Text>;
  return (
    <Grid as="ul" min="104px" gap="md">
      {shows.map((s) => (
        <li key={s.showId}>
          {/* Link interno troca a rota por trás: fecha o modal junto para não ficar por cima da tela nova. */}
          <a href={`#${titlePath('tvmaze', 'tv', String(s.showId))}`} onClick={onNav}>
            <Stack gap="xs">
              <Artwork title={s.name} src={s.posterUrl ?? undefined} ratio="poster" />
              <Text weight="strong" size="sm">
                {s.name}
              </Text>
              {(s.role || s.voice) && (
                <Text tone="dim" size="sm">
                  {[s.role, s.voice ? 'voz' : null].filter(Boolean).join(' · ')}
                </Text>
              )}
              <Text tone="dim" size="sm" numeric>
                {[s.year, s.rating ? `★ ${s.rating.toFixed(1)}` : null].filter(Boolean).join(' · ')}
              </Text>
            </Stack>
          </a>
        </li>
      ))}
    </Grid>
  );
}

function PersonDialog({ seed, onClose }: { seed: PersonModalSeed; onClose: () => void }) {
  const [res, setRes] = useState<Load>({ status: 'loading' });
  useEffect(() => {
    let live = true;
    getTvmazePersonCard(seed.id)
      .then((card) => live && setRes({ status: 'ok', card }))
      .catch(() => live && setRes({ status: 'error' }));
    return () => {
      live = false;
    };
  }, [seed.id]);
  const personHref = `#/person/tvmaze/${seed.id}`;
  return (
    <Dialog open onClose={onClose} title={seed.name} className={MODAL_WIDTH}>
      <Stack direction="row" gap="lg" wrap={false}>
        <Avatar name={seed.name} src={seed.imageUrl ?? undefined} size={104} />
        <Stack gap="xs">
          <Text tone="dim">Elenco de {seed.seriesTitle}</Text>
          {seed.role && <Text tone="dim">{seed.role}</Text>}
          {res.status === 'ok' && <Text tone="dim" size="sm">{personFacts(res.card.person).join(' · ')}</Text>}
        </Stack>
      </Stack>
      <Stack gap="lg" aria-busy={res.status === 'loading' || undefined}>
        {res.status === 'loading' && <Skeleton rows={4} label="Carregando pessoa…" />}
        {res.status === 'error' && (
          <Text as="p" tone="dim" size="sm" role="alert">
            Não foi possível carregar os dados agora.{' '}
            <a href={personHref} onClick={onClose}>
              Abrir a página da pessoa
            </a>
          </Text>
        )}
        {res.status === 'ok' && (
          <>
            {res.card.bio ? (
              <section aria-label="Biografia">
                <Text as="p">{res.card.bio.extract}</Text>
                <Text as="p" tone="dim" size="sm">
                  Resumo da{' '}
                  <a href={res.card.bio.url} target="_blank" rel="noopener noreferrer">
                    Wikipédia{res.card.bio.lang === 'en' ? ' (em inglês)' : ''}
                  </a>
                  , licença CC BY-SA.
                </Text>
              </section>
            ) : (
              <Text as="p" tone="dim" size="sm">
                Sem biografia confiável encontrada para esta pessoa.
              </Text>
            )}
            <section aria-labelledby="person-modal-shows">
              <h3 id="person-modal-shows">
                Outras séries <Text as="span" tone="dim">{res.card.person.cast.length} créditos na TV</Text>
              </h3>
              <Shows card={res.card} currentShowId={seed.currentShowId} onNav={onClose} />
            </section>
            <Text as="p" tone="dim" size="sm">
              Filmes não aparecem: a TVmaze só cobre TV.{' '}
              <a href={personHref} onClick={onClose}>
                Ver página completa
              </a>{' '}
              · dados:{' '}
              <a href={res.card.attribution.url} target="_blank" rel="noopener noreferrer">
                TVmaze
              </a>
              .
            </Text>
          </>
        )}
      </Stack>
    </Dialog>
  );
}

let closeOpen: (() => void) | null = null;

/** Modal de uma pessoa do elenco: foto e personagem na hora; dados, mini bio e outras séries assim que chegam. */
export const openPersonModal = (seed: PersonModalSeed): void => {
  closeOpen?.();
  const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  const close = openOverlay((closeOverlay) => (
    <PersonDialog
      seed={seed}
      onClose={() => {
        closeOverlay();
        if (closeOpen === close) closeOpen = null;
        if (opener?.isConnected) opener.focus();
      }}
    />
  ));
  closeOpen = close;
};
