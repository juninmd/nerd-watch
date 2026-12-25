import { Button, Menu, SearchField, Select, SubTabs } from '@juninmd/sonido';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SavedViewSort } from '../../server/saved-views/schema.ts';
import { bulkLibrary, type LibraryItemDto, listLibrary } from '../api/index.ts';
import { isAbortError } from '../api/http.ts';
import { listSavedViews, type SavedViewDto } from '../api/saved-views.ts';
import { invalidatePaletteData } from '../app/command-palette.ts';
import { replaceRoute } from '../app/router.ts';
import { showToast } from '../app/state.ts';
import { useAbortable } from '../app/use-abortable.ts';
import { FilterPopover } from '../ui/filter-popover.tsx';
import { Icon } from '../ui/icon.tsx';
import { PageHead } from '../ui/page-head.tsx';
import { pluralize } from '../ui/pluralize.ts';
import { STATUS_OPTIONS } from '../ui/poster-badges.ts';
import { LibraryBody } from './library-body.tsx';
import { LibraryBulkBar } from './library-bulk-bar.tsx';
import {
  applyLibraryQuery,
  countByStatus,
  EMPTY_LIBRARY_STATE,
  filterByQuery,
  filterBySource,
  filterByTag,
  libraryPath,
  type LibraryState,
  readLibraryState,
  type SourceFilter,
  tagCounts,
} from './library-filter.ts';
import { type Layout, loadLayout, saveLayout } from './library-grid.tsx';
import { LIBRARY_SORTS as SORTS, LIBRARY_SOURCES as SOURCES } from './library-options.ts';
import { openManualTitleDialog } from './manual-title-dialog.tsx';
import { openPickDialog } from './pick-dialog.tsx';
import { SavedViewsBar } from './saved-views-bar.tsx';
import { useAlive } from './use-alive.ts';
import { useLibrarySearch } from './use-library-search.ts';

/** Biblioteca: tudo que o usuário marcou. Status à vista; origem, tag e ordem no botão de filtros; tudo no endereço. */
export function LibraryPage({ query }: { query: URLSearchParams }) {
  const [items, setItems] = useState<LibraryItemDto[] | 'loading' | 'error'>('loading');
  const [filters, setFilters] = useState(() => readLibraryState(query));
  const { status, source, sort, name, tag } = filters;
  const [layout, setLayout] = useState<Layout>(loadLayout);
  const [selecting, setSelecting] = useState(false);
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const [views, setViews] = useState<SavedViewDto[]>([]);
  const [busy, setBusy] = useState(false);
  const alive = useAlive();
  const { signal, reload } = useAbortable();
  const loadSeq = useRef(0);

  const list = useMemo(() => (Array.isArray(items) ? items : []), [items]);
  const tags = useMemo(() => tagCounts(list), [list]);
  // A tag escolhida pode sumir (removida de todos os títulos): aí o filtro volta a "todas".
  const activeTag = tags.some((t) => t.tag === tag) ? tag : '';
  const serverMatches = useLibrarySearch(name);
  const named = useMemo(() => filterByTag(filterByQuery(list, name, serverMatches), activeTag), [list, name, serverMatches, activeTag]);
  const shown = useMemo(() => applyLibraryQuery(named, { status, source, sort }), [named, status, source, sort]);
  const counts = useMemo(() => countByStatus(filterBySource(named, source)), [named, source]);

  const load = useCallback(() => {
    const seq = ++loadSeq.current;
    listLibrary(undefined, signal)
      .then((data) => {
        if (seq !== loadSeq.current || signal.aborted) return;
        setItems(data.items);
        const present = new Set(data.items.map((i) => i.titleId));
        setPicked((prev) => new Set([...prev].filter((id) => present.has(id))));
      })
      .catch((err: unknown) => {
        if (seq === loadSeq.current && !isAbortError(err)) setItems('error');
      });
  }, [signal]);

  const refreshViews = useCallback(
    () =>
      listSavedViews()
        .then((data) => {
          invalidatePaletteData();
          if (alive.current) setViews(data.items);
          return data.items;
        })
        .catch(() => {
          showToast('Não foi possível carregar as visões salvas');
          return [] as SavedViewDto[];
        }),
    [alive],
  );

  /** Trocar filtro muda o que é "todos"; manter a seleção de itens fora da vista deixaria o lote agir no escuro. */
  const resetSelection = useCallback(() => setPicked(new Set()), []);

  const change = useCallback(
    (patch: Partial<LibraryState>) => {
      setFilters((prev) => ({ ...prev, ...patch }));
      resetSelection();
    },
    [resetSelection],
  );

  const changeLayout = useCallback((next: Layout) => {
    setLayout(next);
    saveLayout(next);
  }, []);

  /** Uma visão salva: aplica filtro, origem, ordem e layout de uma vez. */
  const applyView = useCallback(
    ({ query: view }: Pick<SavedViewDto, 'query'>) => {
      change({ status: view.status, source: view.source, sort: view.sort });
      changeLayout(view.layout);
    },
    [change, changeLayout],
  );

  // O endereço acompanha os filtros: recarregar ou voltar de uma ficha devolve a mesma vista.
  const synced = useRef(false);
  useEffect(() => {
    if (synced.current) replaceRoute(libraryPath(filters));
    synced.current = true;
  }, [filters]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    // Link "abrir visão" (paleta Ctrl K): aplica a visão assim que as visões carregarem.
    void refreshViews().then((loaded) => {
      const wanted = query.get('view');
      const view = loaded.find((v) => v.id === wanted);
      if (!alive.current) return;
      if (view) applyView(view);
      else if (wanted) showToast('Essa visão salva não existe mais');
    });
  }, []);

  // Sem nada visível não há o que selecionar: sai do modo lote em vez de ficar em "0 de 0 selecionados".
  useEffect(() => {
    if (Array.isArray(items) && shown.length === 0 && selecting) {
      setSelecting(false);
      setPicked(new Set());
    }
  }, [items, shown.length, selecting]);

  const toggle = useCallback(
    (id: string) =>
      setPicked((prev) => {
        const next = new Set(prev);
        if (!next.delete(id)) next.add(id);
        return next;
      }),
    [],
  );

  const apply = (input: Parameters<typeof bulkLibrary>[0], doneMessage: (n: number) => string) => {
    setBusy(true);
    bulkLibrary(input)
      .then((res) => {
        showToast(doneMessage(res.affected));
        if (!alive.current) return;
        setPicked(new Set());
        setSelecting(false);
        load();
      })
      .catch((err) => showToast(err instanceof Error ? err.message : 'Falha ao aplicar a ação'))
      .finally(() => alive.current && setBusy(false));
  };

  const refined = [source !== 'all', activeTag !== '', sort !== 'recent'].filter(Boolean).length;

  return (
    <>
      <PageHead
        title="Biblioteca"
        description={Array.isArray(items) ? pluralize(items.length, 'título salvo', 'títulos salvos') : undefined}
        actions={
          <>
            <Button variant="secondary" iconStart={<Icon name="dice" size="sm" />} onClick={openPickDialog}>
              O que assistir hoje
            </Button>
            <Menu
              align="end"
              trigger="Ações"
              items={[
                { key: 'add', label: 'Adicionar à mão', icon: <Icon name="plus" size="sm" />, onSelect: () => openManualTitleDialog() },
                {
                  key: 'select',
                  label: selecting ? 'Cancelar seleção' : 'Selecionar',
                  icon: <Icon name={selecting ? 'x' : 'select'} size="sm" />,
                  onSelect: () => {
                    setSelecting(!selecting);
                    resetSelection();
                  },
                },
              ]}
            />
          </>
        }
      />
      <div className="library-filters">
        <SubTabs
          className="chip-row"
          label="Filtrar por status"
          items={[{ key: 'all', label: 'Tudo', badge: counts.all }, ...STATUS_OPTIONS.map((c) => ({ ...c, badge: counts[c.key] }))]}
          value={status}
          onChange={(v) => change({ status: v })}
        />
        <div className="toolbar">
          <SearchField label="Filtrar por nome" placeholder="Filtrar por nome" value={name} onChange={(v) => change({ name: v })} />
          <FilterPopover active={refined}>
            <Select label="Origem" options={SOURCES} value={source} onChange={(v) => change({ source: v as SourceFilter })} />
            {tags.length > 0 && (
              <Select
                label="Tag"
                options={[{ value: '', label: 'Todas' }, ...tags.map((t) => ({ value: t.tag, label: `${t.tag} (${t.count})` }))]}
                value={activeTag}
                onChange={(v) => change({ tag: v })}
              />
            )}
            <Select label="Ordenar por" options={SORTS} value={sort} onChange={(v) => change({ sort: v as SavedViewSort })} />
            {/* Grade ou lista é uma escolha entre dois modos: controle segmentado, não botão que liga e desliga. */}
            <SubTabs
              label="Exibição"
              items={[
                { key: 'grid', label: 'Grade' },
                { key: 'list', label: 'Lista' },
              ]}
              value={layout}
              onChange={changeLayout}
            />
          </FilterPopover>
          <SavedViewsBar views={views} current={{ status, source, layout, sort }} onApply={applyView} onRefresh={refreshViews} />
        </div>
      </div>
      {selecting && (
        <LibraryBulkBar
          picked={[...picked]}
          shown={shown.length}
          busy={busy}
          onToggleAll={() => setPicked(picked.size === shown.length ? new Set() : new Set(shown.map((i) => i.titleId)))}
          onStatus={(watchStatus) =>
            apply({ titleIds: [...picked], action: 'status', watchStatus }, (n) => `${pluralize(n, 'item atualizado', 'itens atualizados')}`)
          }
          onRemove={() => {
            // A confirmação em dois passos vive no próprio botão (`ConfirmButton`), não no `confirm()` nativo.
            apply({ titleIds: [...picked], action: 'remove' }, (n) => `${pluralize(n, 'item removido', 'itens removidos')}`);
          }}
        />
      )}
      <div id="lib-list">
        <LibraryBody
          items={items}
          shown={shown}
          layout={layout}
          selecting={selecting}
          picked={picked}
          onToggle={toggle}
          onPickedChange={setPicked}
          onRetry={() => {
            setItems('loading');
            reload();
          }}
          onClearFilters={() => change(EMPTY_LIBRARY_STATE)}
        />
      </div>
    </>
  );
}
