import { Button, EmptyState, SearchField, Select, Skeleton, SubTabs } from '@juninmd/sonido';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { SavedViewSort } from '../../server/saved-views/schema.ts';
import type { WatchStatus } from '../../server/types.ts';
import { bulkLibrary, type LibraryItemDto, listLibrary } from '../api/index.ts';
import { isAbortError } from '../api/http.ts';
import { listSavedViews, type SavedViewDto } from '../api/saved-views.ts';
import { invalidatePaletteData } from '../app/command-palette.ts';
import { showToast } from '../app/state.ts';
import { useAbortable } from '../app/use-abortable.ts';
import { Icon } from '../ui/icon.tsx';
import { RetryState } from '../ui/retry-state.tsx';
import { LibraryBulkBar } from './library-bulk-bar.tsx';
import {
  applyLibraryQuery,
  countByStatus,
  filterByName,
  filterBySource,
  filterByTag,
  type SourceFilter,
  type StatusFilter,
  tagCounts,
} from './library-filter.ts';
import { type Layout, LibraryGrid, loadLayout, saveLayout } from './library-grid.tsx';
import { LIBRARY_SORTS as SORTS, LIBRARY_SOURCES as SOURCES } from './library-options.ts';
import { openManualTitleDialog } from './manual-title-dialog.tsx';
import { openPickDialog } from './pick-dialog.tsx';
import { SavedViewsBar } from './saved-views-bar.tsx';
import { useAlive } from './use-alive.ts';

const STATUS_CHIPS: Array<{ key: WatchStatus; label: string }> = [
  { key: 'watching', label: 'Assistindo' },
  { key: 'want', label: 'Quero ver' },
  { key: 'watched', label: 'Assistido' },
  { key: 'dropped', label: 'Abandonado' },
];

/** Biblioteca: tudo que o usuário marcou, com abas por status, filtro de origem, grade/lista e ações em lote. */
export function LibraryPage({ query }: { query: URLSearchParams }) {
  const [items, setItems] = useState<LibraryItemDto[] | 'loading' | 'error'>('loading');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [source, setSource] = useState<SourceFilter>('all');
  const [sort, setSort] = useState<SavedViewSort>('recent');
  const [nameQuery, setNameQuery] = useState('');
  const [tag, setTag] = useState('');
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
  const named = useMemo(() => filterByTag(filterByName(list, nameQuery), activeTag), [list, nameQuery, activeTag]);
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
  const resetSelection = () => setPicked(new Set());

  /** Uma visão salva: aplica filtro, origem, ordem e layout de uma vez. */
  const applyView = useCallback((view: Pick<SavedViewDto, 'query'>) => {
    setStatus(view.query.status);
    setSource(view.query.source);
    setSort(view.query.sort);
    setLayout(view.query.layout);
    saveLayout(view.query.layout);
    setPicked(new Set());
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    // Link "abrir visão" (paleta Ctrl K): aplica a visão assim que as visões carregarem.
    void refreshViews().then((loaded) => {
      const view = loaded.find((v) => v.id === query.get('view'));
      if (view && alive.current) applyView(view);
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

  const clearFilters = () => {
    setStatus('all');
    setSource('all');
    setNameQuery('');
    resetSelection();
  };

  const body = (() => {
    if (items === 'loading') return <Skeleton label="Carregando biblioteca…" rows={6} media />;
    if (items === 'error')
      return (
        <RetryState
          title="Não foi possível carregar sua biblioteca"
          onRetry={() => {
            setItems('loading');
            reload();
          }}
        />
      );
    if (shown.length === 0) {
      return items.length === 0 ? (
        <EmptyState
          icon={<Icon name="inbox" />}
          title="Sua biblioteca está vazia"
          description={
            <>
              <a href="#/search">busque algo</a> para adicionar
            </>
          }
        />
      ) : (
        <EmptyState
          icon={<Icon name="inbox" />}
          title="Nada neste filtro"
          action={
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Limpar filtros
            </Button>
          }
        />
      );
    }
    return <LibraryGrid items={shown} layout={layout} selecting={selecting} picked={picked} onToggle={toggle} />;
  })();

  return (
    <>
      <header className="view-head">
        <h1 className="view-title">Biblioteca</h1>
        <p className="view-subtitle">Tudo o que você marcou, de "quero ver" a "abandonado".</p>
      </header>
      <div className="toolbar">
        <SubTabs
          label="Filtrar por status"
          items={[{ key: 'all', label: 'Tudo', badge: counts.all }, ...STATUS_CHIPS.map((c) => ({ ...c, badge: counts[c.key] }))]}
          value={status}
          onChange={(v) => {
            setStatus(v);
            resetSelection();
          }}
        />
        <SearchField
          label="Filtrar por nome"
          placeholder="Filtrar por nome"
          value={nameQuery}
          onChange={(v) => {
            setNameQuery(v);
            resetSelection();
          }}
        />
      </div>
      {/* Segunda linha: seletores rotulados alinhados pela base com as ações e as visões salvas. */}
      <div className="toolbar library-toolbar">
        <Select
          label="Origem"
          options={SOURCES}
          value={source}
          onChange={(v) => {
            setSource(v as SourceFilter);
            resetSelection();
          }}
        />
        {tags.length > 0 && (
          <Select
            label="Tag"
            options={[{ value: '', label: 'Todas' }, ...tags.map((t) => ({ value: t.tag, label: `${t.tag} (${t.count})` }))]}
            value={activeTag}
            onChange={(v) => {
              setTag(v);
              resetSelection();
            }}
          />
        )}
        <Select label="Ordenar por" options={SORTS} value={sort} onChange={(v) => setSort(v as SavedViewSort)} />
        <span className="toolbar-spacer" />
        <Button variant="ghost" size="sm" iconStart={<Icon name="plus" size="sm" />} onClick={() => openManualTitleDialog()}>
          Adicionar à mão
        </Button>
        <Button variant="ghost" size="sm" iconStart={<Icon name="dice" size="sm" />} onClick={openPickDialog}>
          O que assistir hoje
        </Button>
        {/* Grade ou lista é uma escolha entre dois modos: controle segmentado, não botão que liga e desliga. */}
        <SubTabs
          label="Exibição"
          items={[
            { key: 'grid', label: 'Grade' },
            { key: 'list', label: 'Lista' },
          ]}
          value={layout}
          onChange={(next) => {
            setLayout(next);
            saveLayout(next);
          }}
        />
        <Button
          variant="ghost"
          size="sm"
          aria-pressed={selecting}
          iconStart={<Icon name={selecting ? 'x' : 'select'} size="sm" />}
          onClick={() => {
            setSelecting(!selecting);
            resetSelection();
          }}
        >
          {selecting ? 'Cancelar seleção' : 'Selecionar'}
        </Button>
        <SavedViewsBar
          views={views}
          current={{ status, source, layout, sort }}
          onApply={applyView}
          onRefresh={refreshViews}
        />
      </div>
      {selecting && (
        <LibraryBulkBar
          picked={[...picked]}
          shown={shown.length}
          busy={busy}
          onToggleAll={() => setPicked(picked.size === shown.length ? new Set() : new Set(shown.map((i) => i.titleId)))}
          onStatus={(watchStatus) =>
            apply({ titleIds: [...picked], action: 'status', watchStatus }, (n) => `${n} item(ns) atualizado(s)`)
          }
          onRemove={() => {
            if (
              !confirm(
                `Remover ${picked.size} item(ns) da biblioteca? Notas e status somem; o título continua disponível na busca.`,
              )
            )
              return;
            apply({ titleIds: [...picked], action: 'remove' }, (n) => `${n} item(ns) removido(s)`);
          }}
        />
      )}
      <div id="lib-list">{body}</div>
    </>
  );
}
