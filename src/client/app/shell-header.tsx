/** Barra superior da casca: letreiro, busca, menu do celular e ações. A navegação fica na cápsula ou no menu lateral. */
import { SeasonMark } from './season-fx.tsx';
import { AppHeader, Button, Kbd } from '@juninmd/sonido';
import { Icon } from '../ui/icon.tsx';
import { ThemeButton } from './theme-button.tsx';
import type { ShellLayout } from './shell-layout.ts';

export interface TopHeaderProps {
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
  return (
    <AppHeader
      className="topbar sticky z-10"
      brand={
        <span className="nw-wordmark">
          <Icon name="reel" />
          Nerd Watch
          <SeasonMark />
        </span>
      }
      brandIcon={<Icon name="reel" />}
      brandHref="#/"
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
              size="icon"
              aria-label="Menu com nomes"
              title="Menu com nomes"
              aria-pressed={!layout.capsule}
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
