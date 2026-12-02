/** Barra superior da casca: marca, links no modo "topo", busca, menu do celular e ações. */
import { AppHeader, Button, Kbd } from '@juninmd/sonido';
import { Icon } from '../ui/icon.tsx';
import { ThemeButton } from './theme-button.tsx';
import { isNavActive, NAV_ITEMS } from './nav-model.ts';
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
}: TopHeaderProps) {
  const links = layout.topLinks
    ? NAV_ITEMS.map((it) => ({ href: `#${it.path}`, label: it.label, current: isNavActive(it, activePath) }))
    : [];
  return (
    <AppHeader
      brand="nerd-watch"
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
          iconEnd={<Kbd>{paletteKey}</Kbd>}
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
              variant="ghost"
              size="icon"
              aria-label={layout.topLinks ? 'Usar menu lateral' : 'Usar menu no topo'}
              title={layout.topLinks ? 'Usar menu lateral' : 'Usar menu no topo'}
              aria-pressed={layout.topLinks}
              onClick={onToggleNavTop}
            >
              <Icon name="panel" size="sm" />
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
              Link
            </Button>
          )}
        </>
      }
    />
  );
}
