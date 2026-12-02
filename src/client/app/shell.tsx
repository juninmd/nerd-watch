/**
 * Casca do app em React com os componentes do Sonido: menu lateral (NavRail), barra superior e rodapé do menu.
 * A tela atual vem do store (`page`); `main.ts` resolve a rota e faz a troca dentro da transição de tela.
 * Sem CSS da casca: o que some em cada largura vem de `shellLayout` (app/shell-layout.ts).
 */
import { Button, Kbd, NavRail, Stack, Text, ToastProvider } from '@juninmd/sonido';
import { Fragment, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { PlayerDock } from '../player/player-dock-bar.tsx';
import { Icon } from '../ui/icon.tsx';
import { OverlayHost } from '../ui/overlay.tsx';
import { ToastBridge } from '../ui/toast-bridge.tsx';
import { MobileTabs } from './mobile-tabs.tsx';
import { isNavActive, NAV_GROUPS } from './nav-model.ts';
import { OfflineBanner } from './route-fallback.tsx';
import { SectionTabs } from './section-tabs.tsx';
import { shellLayout, NARROW_QUERY, ASIDE_DESKTOP, ASIDE_DRAWER, MAIN_COLUMN, SCRIM, SR_ONLY } from './shell-layout.ts';
import { TopHeader } from './shell-header.tsx';
import type { ShellStore } from './shell-store.ts';
import { THEME_LABEL } from './theme.ts';
import { useMediaQuery } from './use-media-query.ts';

const THEME_ICON = { dark: 'moon', light: 'sun', system: 'monitor' } as const;

export interface ShellActions {
  navigate: (path: string) => void;
  toggleCompact: () => void;
  toggleNavTop: () => void;
  setDrawer: (open: boolean) => void;
  toggleTheme: () => void;
  logout: () => void;
  openPalette: () => void;
  copyLink: () => void;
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
  return (
    <ToastProvider>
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
      <Stack direction="row" gap="none" align="start">
        {layout.sidebar && (
          <aside id="sidebar" aria-label="Menu lateral" style={narrow ? ASIDE_DRAWER : ASIDE_DESKTOP}>
            <NavRail
              label="Principal"
              compact={layout.sidebarCompact}
              groups={GROUPS}
              value={activeKey(s.activePath)}
              onChange={actions.navigate}
              brand={
                <Stack direction="row" gap="sm" align="center">
                  <Icon name="film" />
                  <Text as="span" weight="strong">
                    nerd-watch
                  </Text>
                </Stack>
              }
            />
            <Stack gap="sm" style={{ padding: 'var(--sn-space-3)' }}>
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
              <Button
                variant="secondary"
                size="sm"
                iconStart={<Icon name={THEME_ICON[s.theme]} size="sm" />}
                iconEnd={s.compact ? undefined : <Kbd>v</Kbd>}
                title="Alternar tema"
                aria-label={`Tema: ${THEME_LABEL[s.theme]}`}
                onClick={actions.toggleTheme}
              >
                {s.compact ? null : `Tema: ${THEME_LABEL[s.theme]}`}
              </Button>
              {s.showLogout && (
                <Button variant="secondary" size="sm" iconStart={<Icon name="logout" size="sm" />} onClick={actions.logout}>
                  {s.compact ? null : 'Sair'}
                </Button>
              )}
            </Stack>
          </aside>
        )}
        {layout.scrim && <div style={SCRIM} onClick={() => actions.setDrawer(false)} aria-hidden="true" />}
        <div style={MAIN_COLUMN}>
          <TopHeader
            activePath={s.activePath}
            layout={layout}
            drawerOpen={s.drawerOpen}
            paletteKey={paletteKey}
            canShare={canShare}
            onMenu={() => actions.setDrawer(!s.drawerOpen)}
            onToggleNavTop={actions.toggleNavTop}
            onOpenPalette={actions.openPalette}
            onCopyLink={actions.copyLink}
          />
          <OfflineBanner />
          <main id="view" tabIndex={-1}>
            <SectionTabs activePath={s.activePath} />
            <Fragment key={s.routeKey}>{s.page}</Fragment>
          </main>
          <div id="route-announcer" aria-live="polite" style={SR_ONLY} />
        </div>
      </Stack>
      {layout.tabs && <MobileTabs activePath={s.activePath} drawerOpen={s.drawerOpen} onMore={() => actions.setDrawer(!s.drawerOpen)} />}
      <PlayerDock />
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
