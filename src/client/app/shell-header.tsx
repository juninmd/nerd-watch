/** Barra superior da casca: marca, links no modo "topo", busca, menu do celular e ações. */
import { AppHeader, Button, Kbd } from '@juninmd/sonido';
import { Icon } from '../ui/icon.tsx';
import { ThemeButton } from './theme-button.tsx';
import { isNavActive, MOBILE_TABS } from './nav-model.ts';
import type { ShellLayout } from './shell-layout.ts';

export interface TopHeaderProps {
  activePath: string;
  layout: ShellLayout;
  drawerOpen: boolean;
  paletteKey: string;
  canShare: boolean;
  onMenu: () => void;
  onToggleNavTop: () => void;
  onOpenPalette: () => void;
  onCopyLink: () => void;
  onLogout?: () => void;
}

export function TopHeader({
  activePath,
  layout,
  drawerOpen,
  paletteKey,
  canShare,
  onMenu,
  onToggleNavTop,
  onOpenPalette,
  onCopyLink,
  onLogout,
}: TopHeaderProps) {
  const links = layout.topLinks
    ? MOBILE_TABS.map((it) => ({ href: `#${it.path}`, label: it.label, current: isNavActive(it, activePath) }))
    : [];
  return (
    <AppHeader
      className="topbar sticky top-0 z-10 bg-[var(--sn-color-bg)]"
      brand={
        <span className="inline-flex items-center gap-2 text-base font-black tracking-tight">
          <span className="grid size-8 place-items-center rounded-lg bg-[var(--sn-color-accent-solid)] text-[var(--sn-color-btn-primary-fg)]" aria-hidden="true">
            <Icon name="film" size="sm" />
          </span>
          Nerd Watch
        </span>
      }
      brandIcon={<Icon name="film" />}
      brandHref="#/"
      links={links}
      onMenu={layout.menuButton ? onMenu : undefined}
      menuOpen={drawerOpen}
      search={
        <Button
          variant="secondary"
          className="w-full justify-start"
          aria-haspopup="dialog"
          iconStart={<Icon name="search" />}
          iconEnd={<Kbd className="max-[1120px]:hidden">{paletteKey}</Kbd>}
          onClick={onOpenPalette}
        >
          Buscar…
        </Button>
      }
      searchCompact={
        <Button variant="secondary" size="icon" aria-haspopup="dialog" aria-label="Buscar" onClick={onOpenPalette}>
          <Icon name="search" />
        </Button>
      }
      actions={
        <>
          <ThemeButton />
          {layout.sidebarToggles && (
            <Button
              variant="secondary"
              size="sm"
              iconStart={<Icon name="menu" size="sm" />}
              aria-label={layout.topLinks ? 'Mais telas: usar menu lateral' : 'Topo: usar menu no topo'}
              title={layout.topLinks ? 'Usar menu lateral' : 'Usar menu no topo'}
              aria-pressed={layout.topLinks}
              onClick={onToggleNavTop}
            >
              {layout.topLinks ? 'Mais' : 'Topo'}
            </Button>
          )}
          {canShare && (
            <Button
              variant="secondary"
              size="sm"
              iconStart={<Icon name="link" size="sm" />}
              aria-label="Copiar link desta tela"
              title="Copiar link desta tela"
              onClick={onCopyLink}
            >
              <span className="max-[1120px]:hidden">Link</span>
            </Button>
          )}
          {onLogout && (
            <Button variant="ghost" size="icon" aria-label="Sair" title="Sair" onClick={onLogout}>
              <Icon name="logout" size="sm" />
            </Button>
          )}
        </>
      }
    />
  );
}
