import { Artwork, Button, Card, EmptyState, Skeleton } from '@juninmd/sonido';
import { useEffect, useState } from 'react';
import { type DiaryEntryDto, getDiary } from '../api/library.ts';
import type { CatalogSource } from '../api/index.ts';
import { navigate } from '../app/router.ts';
import { showToast } from '../app/state.ts';
import { useAlive } from '../library/use-alive.ts';
import { Icon } from '../ui/icon.tsx';
import { RetryState } from '../ui/retry-state.tsx';
import { titlePath } from '../ui/title-link.ts';
import { dayLabel, groupByMonth, ratingLabel } from './diary-model.ts';

const PAGE = 50;

type State = { items: DiaryEntryDto[]; total: number } | 'loading' | 'error';

/** Diário: cada vez que você terminou algo (revisões contam de novo), por mês, com a nota da hora. */
export function DiaryPage() {
  const [state, setState] = useState<State>('loading');
  const [more, setMore] = useState(false);
  const alive = useAlive();

  const load = (offset: number) => {
    if (offset > 0) setMore(true);
    getDiary(PAGE, offset)
      .then((page) => {
        if (!alive.current) return;
        setState((prev) => ({ items: offset === 0 || typeof prev === 'string' ? page.items : [...prev.items, ...page.items], total: page.total }));
      })
      .catch(() => {
        if (!alive.current) return;
        if (offset === 0) setState('error');
        else showToast('Não foi possível carregar mais');
      })
      .finally(() => alive.current && setMore(false));
  };
  useEffect(() => load(0), []);

  const retry = () => {
    setState('loading');
    load(0);
  };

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
                const go = () => navigate(titlePath(e.title.source as CatalogSource, e.title.source === 'archive' ? '_' : e.title.mediaType, e.title.sourceId));
                return (
                  <Card
                    key={e.id}
                    className="calendar-item diary-item"
                    interactive
                    padding="sm"
                    role="link"
                    tabIndex={0}
                    onClick={go}
                    onKeyDown={(ev) => ev.key === 'Enter' && go()}
                  >
                    <Artwork className="thumb" title={e.title.title} src={e.title.posterUrl ?? undefined} ratio="poster" />
                    <div className="info">
                      <div className="t">{e.title.title}</div>
                      <div className="s">{ratingLabel(e.rating)}</div>
                    </div>
                    <div className="s">{dayLabel(e.at)}</div>
                  </Card>
                );
              })}
            </div>
          </section>
        ))}
        {state.items.length < state.total && (
          <Button variant="ghost" size="sm" loading={more} onClick={() => load(state.items.length)}>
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
