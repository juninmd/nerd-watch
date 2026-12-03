import { Button, EmptyState, Grid, PageHeader, Section, Skeleton, Stack, TextField } from '@juninmd/sonido';
import { type FormEvent, useEffect, useState } from 'react';
import { createList, listLists } from '../api/lists.ts';
import { listSavedViews, listSmartCounts } from '../api/saved-views.ts';
import { navigate } from '../app/router.ts';
import { showToast } from '../app/state.ts';
import { useAlive } from '../library/use-alive.ts';
import { hasMore, usePagedList } from '../library/use-paged-list.ts';
import { Icon } from '../ui/icon.tsx';
import { RetryState } from '../ui/retry-state.tsx';
import { ListCard } from './list-card.tsx';
import { type SmartList, smartLists } from './smart-lists.ts';

const PAGE = 48;

const plural = (n: number): string => `${n} título${n === 1 ? '' : 's'}`;

/** Listas próprias: grade de cartões com capas, criação rápida e "carregar mais" (sem lista de tamanho ilimitado na tela). */
export function ListsPage() {
  const { state: page, more: loadingMore, loadMore, retry } = usePagedList(
    (offset) => listLists({ limit: PAGE, offset }),
    'Não foi possível carregar mais listas',
  );
  const [smart, setSmart] = useState<SmartList[] | 'error'>([]);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const alive = useAlive();

  useEffect(() => {
    // Falha aqui não derruba as listas comuns, mas a seção avisa em vez de sumir sem explicação.
    void Promise.all([listSavedViews(), listSmartCounts()])
      .then(([views, counts]) => alive.current && setSmart(smartLists(views.items, counts.items)))
      .catch(() => alive.current && setSmart('error'));
  }, []);

  const create = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (creating || !trimmed) return;
    setCreating(true);
    createList({ name: trimmed })
      .then((list) => {
        showToast(`Lista "${list.name}" criada`);
        if (alive.current) navigate(`/lists/${encodeURIComponent(list.id)}`);
      })
      .catch((err: unknown) => {
        if (alive.current) setCreating(false);
        showToast(err instanceof Error ? err.message : 'Não foi possível criar a lista');
      });
  };

  const grid = (() => {
    if (page === 'loading') return <Skeleton label="Carregando listas…" />;
    if (page === 'error')
      return <RetryState title="Não foi possível carregar as listas" onRetry={retry} />;
    if (page.items.length === 0) {
      return (
        <EmptyState
          icon={<Icon name="folder" />}
          title="Nenhuma lista ainda"
          description="Crie a primeira acima, ou adicione títulos a uma lista pela página do título"
        />
      );
    }
    return (
      <Grid min="9.5rem" gap="md" align="start">
        {page.items.map((l) => (
          <ListCard
            key={l.id}
            href={`#/lists/${encodeURIComponent(l.id)}`}
            name={l.name}
            sub={plural(l.itemCount)}
            label={`${l.name}, ${plural(l.itemCount)}`}
            covers={l.covers.map((c) => c.posterUrl)}
          />
        ))}
      </Grid>
    );
  })();

  return (
    <>
      <PageHeader
        title="Listas"
        titleAs="h1"
        variant="plain"
        description="Coleções suas, só neste computador. Um título pode estar em várias listas."
      />
      <Stack as="form" direction="row" gap="sm" align="end" onSubmit={create}>
        <TextField
          label="Nome da nova lista"
          placeholder="nome da nova lista"
          maxLength={80}
          required
          autoComplete="off"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button type="submit" variant="primary" size="sm" iconStart={<Icon name="plus" size="sm" />} loading={creating}>
          Criar lista
        </Button>
      </Stack>
      {grid}
      {hasMore(page) && typeof page === 'object' && (
        <Button variant="ghost" size="sm" loading={loadingMore} onClick={loadMore}>
          Carregar mais ({page.total - page.items.length})
        </Button>
      )}
      {(smart === 'error' || smart.length > 0) && (
        <Section
          title="Listas inteligentes"
          description={
            <>
              Visões salvas da biblioteca. Elas se atualizam sozinhas conforme você marca e avalia. Crie novas na{' '}
              <a href="#/library">biblioteca</a>.
            </>
          }
        >
          {smart === 'error' ? (
            <EmptyState icon={<Icon name="alert" />} title="Não foi possível carregar as listas inteligentes agora" />
          ) : (
            <Grid min="9.5rem" gap="md" align="start">
              {smart.map((l) => (
                // Mesmo cartão das listas comuns, com a regra no lugar do contador seco; leva à biblioteca já filtrada.
                <ListCard
                  key={l.id}
                  href={`#/library?view=${encodeURIComponent(l.id)}`}
                  name={l.name}
                  sub={`${plural(l.count)} · ${l.rule}`}
                  label={`${l.name}, ${plural(l.count)}, lista inteligente`}
                  covers={l.covers}
                />
              ))}
            </Grid>
          )}
        </Section>
      )}
    </>
  );
}
