import { Button, EmptyState, Skeleton, Stack } from '@juninmd/sonido';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { type AddonBoardDto, type AddonItemDto, getAddonCatalog, installAddon, listBoards } from '../api/stremio.ts';
import { showToast } from '../app/state.ts';
import { navigate } from '../app/router.ts';
import { useAbortable } from '../app/use-abortable.ts';
import { Icon } from '../ui/icon.tsx';
import { PageHead } from '../ui/page-head.tsx';
import { PosterCard } from '../ui/poster-card.tsx';
import { Rail } from '../ui/rail.tsx';
import { RetryState } from '../ui/retry-state.tsx';
import { addonItemPath, addonPath } from './addon-links.ts';
import { openCatalogManager } from './catalog-manager.tsx';
import { type CatalogPrefs, mergeFeed, readCatalogPrefs, saveCatalogPrefs, visibleBoards } from './catalog-prefs.ts';
import { groupBoards, MAX_RAILS, RAIL_ITEMS, railsOf, railTitle } from './discover-model.ts';
import { isHiddenType, readHideRules } from '../app/hide-rules.ts';

type LoadBoard = (board: AddonBoardDto) => Promise<AddonItemDto[]>;

/** Um pedido por catálogo na tela: o trilho e o "Meu feed" dividem a mesma resposta. */
export const boardLoader = (): LoadBoard => {
  const cache = new Map<string, Promise<AddonItemDto[]>>();
  return (b) => {
    let p = cache.get(b.key);
    if (!p) {
      p = getAddonCatalog(b.addonId, b.type, b.catalogId);
      cache.set(b.key, p);
      // Falha não fica guardada: o próximo pedido (outro trilho, feed religado) tenta de novo.
      p.catch(() => cache.delete(b.key));
    }
    return p;
  };
};

const itemCard = (addonId: string, item: AddonItemDto) => (
  <PosterCard
    key={`${item.type}:${item.id}`}
    title={item.name}
    posterUrl={item.poster}
    meta={item.year ?? undefined}
    onClick={() => navigate(addonItemPath(addonId, item.type, item.id))}
  />
);

/** "Meu feed": intercala os trilhos visíveis; catálogo que falha só fica de fora. */
function FeedRail({ boards, load }: { boards: AddonBoardDto[]; load: LoadBoard }) {
  const [items, setItems] = useState<{ addonId: string; item: AddonItemDto }[] | null>(null);
  const keys = boards.map((b) => b.key).join('|');
  useEffect(() => {
    let alive = true;
    setItems(null);
    Promise.all(boards.map((b) => load(b).then((list) => list.map((item) => ({ addonId: b.addonId, item }))).catch(() => [])))
      .then((lists) => {
        if (!alive) return;
        const merged = mergeFeed(lists.map((l) => l.map((x) => x.item)));
        const owner = new Map(lists.flat().map((x) => [`${x.item.type}:${x.item.id}`, x.addonId]));
        setItems(merged.map((item) => ({ item, addonId: owner.get(`${item.type}:${item.id}`) ?? '' })));
      });
    return () => {
      alive = false;
    };
  }, [keys]);
  return (
    <Rail title="Meu feed">
      {items === null ? (
        <Skeleton label="Montando seu feed…" rows={2} media />
      ) : items.length === 0 ? (
        <EmptyState title="Nada nos catálogos visíveis agora" />
      ) : (
        items.map((x) => itemCard(x.addonId, x.item))
      )}
    </Rail>
  );
}

type RailState = AddonItemDto[] | 'loading' | { error: string };

/** Um trilho por catálogo; cada um busca sozinho, então um addon lento ou fora do ar só afeta o próprio trilho. */
export function DiscoverRail({ board, load }: { board: AddonBoardDto; load: LoadBoard }) {
  const [state, setState] = useState<RailState>('loading');
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    setState('loading');
    load(board)
      .then((items) => {
        if (alive) setState(items);
      })
      .catch((error: unknown) => {
        if (alive) setState({ error: error instanceof Error ? error.message : 'o addon não respondeu' });
      });
    return () => {
      alive = false;
    };
  }, [board.key, attempt]);

  let body: ReactNode;
  if (state === 'loading') body = <Skeleton label={`Carregando ${board.name}…`} rows={2} media />;
  else if ('error' in state) body = <RetryState title={state.error} onRetry={() => setAttempt((n) => n + 1)} />;
  else if (state.length === 0) body = <EmptyState title="Este catálogo está vazio agora" />;
  else body = state.slice(0, RAIL_ITEMS).map((item) => itemCard(board.addonId, item));

  return (
    <Rail
      title={railTitle(board)}
      action={
        <Button variant="link" size="sm" href={`#${addonPath(board.addonId)}`} aria-label={`Ver tudo: ${railTitle(board)}`}>
          Ver tudo
        </Button>
      }
    >
      {body}
    </Rail>
  );
}

/** Catálogo oficial do Stremio, sem chave: com ele a tela já nasce com trilhos de filmes e séries populares. */
export const CINEMETA_MANIFEST = 'https://v3-cinemeta.strem.io/manifest.json';

function InstallCinemetaButton({ onDone }: { onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const install = () => {
    setBusy(true);
    installAddon(CINEMETA_MANIFEST)
      .then(onDone)
      .catch((error: unknown) => showToast(error instanceof Error ? error.message : 'Não foi possível instalar o Cinemeta'))
      .finally(() => setBusy(false));
  };
  return (
    <Button size="sm" variant="primary" iconStart={<Icon name="plus" size="sm" />} loading={busy} onClick={install}>
      Instalar catálogo Cinemeta
    </Button>
  );
}

type PageState = AddonBoardDto[] | 'loading' | 'error';

/**
 * Tela Descobrir: um trilho por catálogo dos addons instalados. O catálogo é de terceiros e cada
 * trilho é uma requisição externa, então a tela limita quantidade e itens e preenche em paralelo.
 */
export function DiscoverPage() {
  const [boards, setBoards] = useState<PageState>('loading');
  const [prefs, setPrefs] = useState(readCatalogPrefs);
  const load = useMemo(boardLoader, []);
  const { signal, reload } = useAbortable();
  const changePrefs = (p: CatalogPrefs) => {
    setPrefs(p);
    saveCatalogPrefs(p);
  };
  useEffect(() => {
    setBoards('loading');
    listBoards(signal)
      .then((b) => !signal.aborted && setBoards(b))
      .catch(() => !signal.aborted && setBoards('error'));
  }, [signal]);

  if (boards === 'loading') {
    return (
      <Skeleton label="Carregando catálogos…" rows={4} />
    );
  }
  if (boards === 'error') {
    return (
      <RetryState title="Não foi possível listar os catálogos dos addons" onRetry={reload} />
    );
  }
  const groups = groupBoards(boards);
  // Ordem padrão (filmes e séries primeiro) é a base; a escolha do usuário reordena e esconde por cima.
  const hide = readHideRules();
  const all = railsOf(groups, boards.length).filter((b) => !isHiddenType(b.type, hide));
  const rails = visibleBoards(all, prefs).slice(0, MAX_RAILS);
  if (all.length === 0) {
    return (
      <>
        <PageHead title="Descobrir nos addons" />
        <EmptyState
          icon={<Icon name="puzzle" />}
          title="Nenhum addon instalado publica catálogo"
          description="Instale o Cinemeta (o catálogo oficial do Stremio, sem chave) para ver filmes e séries populares aqui. Os addons que só entregam streams aparecem na página do título."
          action={
            <Stack direction="row" gap="sm" justify="center" wrap>
              <InstallCinemetaButton onDone={reload} />
              <Button size="sm" variant="secondary" href="#/addons">
                Gerenciar addons
              </Button>
            </Stack>
          }
        />
      </>
    );
  }
  return (
    <>
      <PageHead
        title="Descobrir nos addons"
        description={`${rails.length} catálogo(s) de ${groups.length} addon(s). O conteúdo é de quem publica cada addon.`}
        actions={
          <Button size="sm" variant="ghost" iconStart={<Icon name="sliders" size="sm" />} onClick={() => openCatalogManager({ boards: all, prefs, onChange: changePrefs })}>
            Gerenciar catálogos
          </Button>
        }
      />
      {prefs.feed && rails.length > 0 && <FeedRail boards={rails} load={load} />}
      {rails.length === 0 && <EmptyState title="Todos os catálogos estão ocultos" description="Use “Gerenciar catálogos” para mostrar de novo." />}
      {rails.map((board) => (
        <DiscoverRail key={board.key} board={board} load={load} />
      ))}
    </>
  );
}
