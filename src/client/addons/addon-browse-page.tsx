import { Button, EmptyState, SearchField, Select, Skeleton, Stack } from '@juninmd/sonido';
import { useEffect, useRef, useState } from 'react';
import { type AddonDto, type AddonItemDto, getAddonCatalog, listAddons } from '../api/stremio.ts';
import { navigate } from '../app/router.ts';
import { usePageTitle } from '../app/use-page-title.ts';
import { BackButton } from '../ui/back.tsx';
import { Icon } from '../ui/icon.tsx';
import { PageHead } from '../ui/page-head.tsx';
import { RetryState } from '../ui/retry-state.tsx';
import { PosterCard } from '../ui/poster-card.tsx';
import { addonItemPath } from './addon-links.ts';

const back = (
  <div>
    <BackButton label="Addons" fallback="/addons" />
  </div>
);

/** Itens já carregados do catálogo; `more` = o addon pagina e a última página não veio vazia. */
type GridState = { items: AddonItemDto[]; more: boolean } | 'loading' | { error: string };

const useDebounced = (value: string, ms: number): string => {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
};

function CatalogGrid({ addon, grid, onRetry }: { addon: AddonDto; grid: GridState; onRetry: () => void }) {
  if (grid === 'loading') return <Skeleton label="Carregando catálogo…" rows={6} media />;
  if ('error' in grid) {
    return <RetryState title={grid.error} onRetry={onRetry} />;
  }
  if (grid.items.length === 0) return <EmptyState icon={<Icon name="search" />} title="Nada encontrado neste catálogo" />;
  return (
    <div className="poster-grid">
      {grid.items.map((item) => (
        <PosterCard
          key={`${item.type}:${item.id}`}
          title={item.name}
          posterUrl={item.poster}
          meta={item.year ?? undefined}
          onClick={() => navigate(addonItemPath(addon.id, item.type, item.id))}
        />
      ))}
    </div>
  );
}

function AddonBrowser({ addon }: { addon: AddonDto }) {
  usePageTitle(addon.name);
  const [catalogIndex, setCatalogIndex] = useState(0);
  const [query, setQuery] = useState('');
  /** Gênero escolhido; `null` = todos. Sempre pertence ao catálogo atual. */
  const [genreChoice, setGenre] = useState<string | null>(null);
  const [grid, setGrid] = useState<GridState>('loading');
  const [loadingMore, setLoadingMore] = useState(false);
  const seq = useRef(0);
  const search = useDebounced(query, 350);
  const cat = addon.catalogs[catalogIndex] ?? addon.catalogs[0];
  // Catálogo com gênero obrigatório não tem "Todos": começa no primeiro gênero que ele declara.
  const genre = genreChoice ?? (cat?.genreRequired ? (cat.genres[0] ?? null) : null);

  const load = (skip: number, prev: AddonItemDto[]) => {
    if (!cat) return;
    const mine = ++seq.current;
    if (skip === 0) setGrid('loading');
    setLoadingMore(skip > 0);
    getAddonCatalog(addon.id, cat.type, cat.id, {
      search: cat.searchable ? search.trim() : undefined,
      skip: skip || undefined,
      genre: genre ?? undefined,
    })
      .then((items) => {
        if (mine !== seq.current) return;
        setGrid({ items: [...prev, ...items], more: cat.paged && items.length > 0 });
      })
      .catch((error: Error) => {
        if (mine !== seq.current) return;
        // Falha ao paginar mantém o que já estava na tela; só a primeira página vira erro.
        setGrid(skip === 0 ? { error: error.message } : { items: prev, more: false });
      })
      .finally(() => {
        if (mine === seq.current) setLoadingMore(false);
      });
  };

  useEffect(() => {
    load(0, []);
    return () => {
      seq.current++;
    };
  }, [cat, genre, search]);

  const changeCatalog = (value: string) => {
    setQuery('');
    setGenre(null);
    setCatalogIndex(Number(value));
  };

  // Chips só com os gêneros que o próprio catálogo declara: gênero inventado voltaria vazio.
  const genres = cat?.genres ?? [];
  const items = typeof grid === 'object' && 'items' in grid ? grid : null;

  return (
    <>
      <PageHead title={addon.name} description={addon.host} />
      <div className="toolbar">
        <Select
          label="Catálogo"
          value={String(catalogIndex)}
          options={addon.catalogs.map((c, i) => ({ value: String(i), label: `${c.name} (${c.type})` }))}
          onChange={changeCatalog}
        />
        {genres.length > 0 && (
          <Select
            label="Gênero"
            options={[...(cat?.genreRequired ? [] : [{ value: '', label: 'Todos' }]), ...genres.map((g) => ({ value: g, label: g }))]}
            value={genre ?? ''}
            onChange={(v) => setGenre(v || null)}
          />
        )}
        <SearchField
          label="Buscar neste catálogo"
          placeholder={cat?.searchable ? 'Buscar neste catálogo' : 'Este catálogo não aceita busca'}
          disabled={!cat?.searchable}
          autoComplete="off"
          value={query}
          onChange={setQuery}
        />
      </div>
      <CatalogGrid addon={addon} grid={grid} onRetry={() => load(0, [])} />
      {items?.more && (
        <Stack direction="row" wrap gap="sm">
          <Button variant="ghost" size="sm" loading={loadingMore} onClick={() => load(items.items.length, items.items)}>
            Carregar mais
          </Button>
        </Stack>
      )}
    </>
  );
}

/** Catálogo de um addon instalado: escolhe o catálogo, busca (se o addon aceitar) e pagina com `skip`. */
export function AddonBrowsePage({ addonId }: { addonId: string }) {
  const [addon, setAddon] = useState<AddonDto | 'loading' | 'error'>('loading');
  useEffect(() => {
    let alive = true;
    listAddons()
      .then((addons) => {
        const found = addons.find((a) => a.id === addonId);
        if (alive) setAddon(found && found.catalogs.length > 0 ? found : 'error');
      })
      .catch(() => {
        if (alive) setAddon('error');
      });
    return () => {
      alive = false;
    };
  }, [addonId]);

  return (
    <>
      {back}
      {addon === 'loading' ? (
        <Skeleton label="Carregando addon…" rows={3} />
      ) : addon === 'error' ? (
        <div role="alert">
          <EmptyState icon={<Icon name="alert" />} titleAs="h1" title="Addon não encontrado ou sem catálogo" />
        </div>
      ) : (
        <AddonBrowser addon={addon} />
      )}
    </>
  );
}
