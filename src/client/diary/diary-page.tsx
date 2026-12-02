import { Artwork, Button, Card, EmptyState, Skeleton } from '@juninmd/sonido';
import { getDiary } from '../api/library.ts';
import type { CatalogSource } from '../api/index.ts';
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
      return <EmptyState icon={<Icon name="clock" />} title="Nada no diário ainda" description="Ele se preenche sozinho quando você marca um título como assistido" />;
    return (
      <>
        {groupByMonth(state.items).map((m) => (
          <section key={m.key} className="section">
            <h2 className="diary-month">{m.label}</h2>
            <div className="calendar-list">
              {m.entries.map((e) => {
                const path = titlePath(e.title.source as CatalogSource, e.title.source === 'archive' ? '_' : e.title.mediaType, e.title.sourceId);
                // Link de verdade (teclado, Enter, menu de contexto); o cartão só enfeita. Mesmo padrão do ListCard.
                return (
                  <a key={e.id} className="list-card" href={`#${path}`}>
                    <Card className="calendar-item diary-item" interactive padding="sm">
                      <Artwork className="thumb" title={e.title.title} src={e.title.posterUrl ?? undefined} ratio="poster" decorative />
                      <div className="info">
                        <div className="t">{e.title.title}</div>
                        <div className="s">{ratingLabel(e.rating)}</div>
                      </div>
                      <div className="s">{dayLabel(e.at)}</div>
                    </Card>
                  </a>
                );
              })}
            </div>
          </section>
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
      <header className="view-head">
        <h1 className="view-title">Diário</h1>
        <p className="view-subtitle">Tudo que você terminou, em ordem, com a nota que deu na hora.</p>
      </header>
      {body}
    </>
  );
}
