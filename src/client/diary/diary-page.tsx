import { Artwork, Button, Card, EmptyState, PageHeader, Section, Skeleton, Stack, Text } from '@juninmd/sonido';
import { getDiary } from '../api/library.ts';
import type { CatalogSource } from '../api/index.ts';
import { CARD_LINK_CLASS, CARD_LINK_STYLE } from '../lists/list-card.tsx';
import { hasMore, usePagedList } from '../library/use-paged-list.ts';
import { Icon } from '../ui/icon.tsx';
import { RetryState } from '../ui/retry-state.tsx';
import { titlePath } from '../ui/title-link.ts';
import { dayLabel, groupByMonth, ratingLabel } from './diary-model.ts';

const PAGE = 50;

/** Diário: cada vez que você terminou algo (revisões contam de novo), por mês, com a nota da hora. */
export function DiaryPage() {
  const { state, more, loadMore, retry } = usePagedList(
    (offset) => getDiary(PAGE, offset),
    'Não foi possível carregar mais',
  );

  const body = (() => {
    if (state === 'loading') return <Skeleton label="Carregando o diário…" rows={6} />;
    if (state === 'error') return <RetryState title="Não foi possível carregar o diário agora" onRetry={retry} />;
    if (state.items.length === 0)
      return <EmptyState icon={<Icon name="clock" />} title="Nada no diário ainda" description="Ele se preenche sozinho quando você marca um título como assistido"
        action={
          <Button size="sm" href="#/library">
            Ver biblioteca
          </Button>
        }
      />;
    return (
      <>
        {groupByMonth(state.items).map((m) => (
          <Section key={m.key} title={m.label}>
            <Stack gap="sm">
              {m.entries.map((e) => {
                const path = titlePath(e.title.source as CatalogSource, e.title.source === 'archive' ? '_' : e.title.mediaType, e.title.sourceId);
                // Link de verdade (teclado, Enter, menu de contexto); o cartão só enfeita. Mesmo padrão do ListCard.
                return (
                  <a key={e.id} href={`#${path}`} className={CARD_LINK_CLASS} style={CARD_LINK_STYLE}>
                    <Card interactive padding="sm">
                      <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-3 sm:grid-cols-[auto_minmax(0,1fr)_auto]">
                        <Artwork
                          title={e.title.title}
                          src={e.title.posterUrl ?? undefined}
                          ratio="poster"
                          width={44}
                          className="row-span-2 sm:row-span-1"
                          decorative
                        />
                        <Stack gap="xs" className="min-w-0">
                          <Text weight="strong" className="[overflow-wrap:anywhere]">{e.title.title}</Text>
                          <Text size="sm" tone="dim">
                            {ratingLabel(e.rating)}
                          </Text>
                        </Stack>
                        <Text size="sm" tone="dim" className="col-start-2 sm:col-start-3">
                          <time dateTime={e.at}>{dayLabel(e.at)}</time>
                        </Text>
                      </div>
                    </Card>
                  </a>
                );
              })}
            </Stack>
          </Section>
        ))}
        {hasMore(state) && (
          <Button variant="ghost" size="sm" loading={more} onClick={loadMore}>
            Carregar mais ({state.total - state.items.length})
          </Button>
        )}
      </>
    );
  })();

  return (
    <>
      <PageHeader
        title="Diário"
        titleAs="h1"
        variant="plain"
        description="Tudo que você terminou, em ordem, com a nota que deu na hora."
      />
      {body}
    </>
  );
}
