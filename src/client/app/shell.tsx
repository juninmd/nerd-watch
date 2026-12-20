/**
 * Casca do app em React com os componentes do Sonido: navegação no topo ou menu lateral (NavRail), barra superior
 * e rodapé do menu.
 * A tela atual vem do store (`page`); `main.ts` resolve a rota e faz a troca dentro da transição de tela.
 * A lógica responsiva vem de `shellLayout` (app/shell-layout.ts).
 */
import { SeasonFx, SeasonMark } from './season-fx.tsx';
import { Button, NavRail, Sheet, Stack, Text, ToastProvider } from '@juninmd/sonido';
import { Fragment, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { PlayerDock } from '../player/player-dock-bar.tsx';
import { PartyDock } from '../party/party-host.tsx';
import { Icon } from '../ui/icon.tsx';
import { OverlayHost } from '../ui/overlay.tsx';
import { ToastBridge } from '../ui/toast-bridge.tsx';
import { MobileTabs } from './mobile-tabs.tsx';
import { isNavActive, NAV_GROUPS } from './nav-model.ts';
import { OfflineBanner } from './route-fallback.tsx';
import { SectionTabs } from './section-tabs.tsx';
import { shellLayout, NARROW_QUERY, MAIN_COLUMN, SR_ONLY } from './shell-layout.ts';
import { TopHeader } from './shell-header.tsx';
import type { ShellStore } from './shell-store.ts';
import type { ProfileActions } from './profiles-ui.tsx';
import { useMediaQuery } from './use-media-query.ts';


export interface ShellActions {
  navigate: (path: string) => void;
  toggleCompact: () => void;
  toggleNavTop: () => void;
  setDrawer: (open: boolean) => void;
  logout: () => void;
  openPalette: () => void;
  copyLink: () => void;
  profiles: ProfileActions;
}

export interface ShellOptions {
  store: ShellStore;
  actions: ShellActions;
  paletteKey: string;
  canShare: boolean;
}

const GROUPS = NAV_GROUPS.map((g) => ({
  title: g.label,
  items: g.items.map((it) => ({ key: it.path, href: `#${it.path}`, label: it.label, icon: <Icon name={it.icon} /> })),
}));

const activeKey = (path: string): string =>
  NAV_GROUPS.flatMap((g) => g.items).find((it) => isNavActive(it, path))?.path ?? '';

/** Player e reprodução ocupam a tela inteira: a barra inferior sairia por cima dos controles. */
const isImmersive = (path: string): boolean => path.startsWith('/watch/') || path.startsWith('/play/');

function Shell({ store, actions, paletteKey, canShare }: ShellOptions) {
  const s = useSyncExternalStore(store.subscribe, store.get);
  const narrow = useMediaQuery(NARROW_QUERY);
  const layout = shellLayout({
    narrow,
    navTop: s.navTop,
    drawerOpen: s.drawerOpen,
    compact: s.compact,
    immersive: isImmersive(s.activePath),
  });
  const compactLabel = s.compact ? 'Expandir menu' : 'Recolher menu';
  const navModeLabel = s.navTop ? 'Usar menu lateral' : 'Usar menu no topo';
  const rail = (
    <NavRail
      label="Principal"
      className="w-full border-0"
      compact={layout.sidebarCompact}
      groups={GROUPS}
      value={activeKey(s.activePath)}
      onChange={actions.navigate}
      brand={
        layout.sidebar && (
          <Stack direction="row" gap="sm" align="center">
            <Icon name="film" />
            <Text as="span" weight="strong">Nerd Watch</Text>
            <SeasonMark />
          </Stack>
        )
      }
    />
  );
  return (
    <ToastProvider>
      <div className="nw-grain" aria-hidden />
      <SeasonFx />
      <ToastBridge />
      {/* biome-ignore lint/a11y/useValidAnchor: skip link aponta para a região `#view` e move o foco; o onClick impede o roteador de tratar o hash como rota */}
      <a
        href="#view"
        className="sn-visually-hidden-focusable"
        onClick={(event) => {
          // O hash é a rota do app: sem preventDefault, `#view` cai na tela de 404.
          event.preventDefault();
          document.getElementById('view')?.focus();
        }}
      >
        pular para o conteúdo
      </a>
      <Stack direction="row" gap="none" align="stretch" className="min-h-dvh">
        {layout.sidebar && (
          <aside
            className="shell-sidebar shrink-0 border-e border-[var(--sn-color-border-soft)]"
            data-compact={layout.sidebarCompact}
            aria-label="Menu lateral"
          >
            <div className="sticky top-0 flex h-dvh flex-col overflow-y-auto">
              {rail}
              <Stack gap="sm" className="mt-auto border-t border-[var(--sn-color-border-soft)] p-3">
                {layout.sidebarToggles && (
                  <Stack direction="row" gap="xs" justify="between">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-pressed={s.compact}
                      aria-label={compactLabel}
                      title={compactLabel}
                      onClick={actions.toggleCompact}
                    >
                      <Icon name="panel" size="sm" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-pressed={s.navTop}
                      aria-label={navModeLabel}
                      title={navModeLabel}
                      onClick={actions.toggleNavTop}
                    >
                      <Icon name="menu" size="sm" />
                    </Button>
                  </Stack>
                )}
                {s.showLogout && (
                  <Button variant="secondary" size="sm" aria-label="Sair" iconStart={<Icon name="logout" size="sm" />} onClick={actions.logout}>
                    {s.compact ? null : 'Sair'}
                  </Button>
                )}
              </Stack>
            </div>
          </aside>
        )}
        <div className="nw-main" style={MAIN_COLUMN}>
          <TopHeader
            layout={layout}
            activePath={s.activePath}
            drawerOpen={layout.drawer}
            paletteKey={paletteKey}
            canShare={canShare}
            onMenu={() => actions.setDrawer(!s.drawerOpen)}
            onToggleNavTop={actions.toggleNavTop}
            onOpenPalette={actions.openPalette}
            onCopyLink={actions.copyLink}
            onLogout={s.showLogout ? actions.logout : undefined}
            profiles={s.profiles}
            profileId={s.profileId}
            profileActions={actions.profiles}
          />
          <OfflineBanner />
          <main id="view" tabIndex={-1}>
            <SectionTabs activePath={s.activePath} />
            <Fragment key={s.routeKey}>{s.page}</Fragment>
          </main>
          <div id="route-announcer" aria-live="polite" style={SR_ONLY} />
        </div>
      </Stack>
      {layout.tabs && <MobileTabs activePath={s.activePath} drawerOpen={layout.drawer} onMore={() => actions.setDrawer(!s.drawerOpen)} />}
      {narrow && (
        <Sheet open={layout.drawer} onOpenChange={actions.setDrawer} portal>
          <Sheet.Content id="sidebar">
            <Sheet.Header>
              <Sheet.Title>Menu de navegação</Sheet.Title>
            </Sheet.Header>
            {rail}
          </Sheet.Content>
        </Sheet>
      )}
      <PlayerDock />
      <PartyDock />
      <OverlayHost />
    </ToastProvider>
  );
}

/** Desenha a casca de forma síncrona: quando volta, `#view` e a barra do player (com o `<video>`) já existem no DOM. */
export const mountShell = (host: HTMLElement, options: ShellOptions): void => {
  const root = createRoot(host);
  flushSync(() => root.render(<Shell {...options} />));
};

/** Aplica uma mudança no store já desenhada: precisa ser síncrona dentro da transição de tela (destaque do menu). */
export const commitShell = (store: ShellStore, patch: Parameters<ShellStore['set']>[0]): void => {
  flushSync(() => store.set(patch));
};
