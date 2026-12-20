/** Barra superior da casca: letreiro, busca, menu do celular e ações. Desktop: navegação em texto no próprio topo; o menu lateral é opcional. */
import { SeasonMark } from './season-fx.tsx';
import { AppHeader, Button, Kbd } from '@juninmd/sonido';
import { Icon } from '../ui/icon.tsx';
import { ThemeButton } from './theme-button.tsx';
import { isNavActive, NAV_ITEMS } from './nav-model.ts';
import type { ShellLayout } from './shell-layout.ts';
import type { Profile } from './profile.ts';
import { type ProfileActions, ProfileButton } from './profiles-ui.tsx';

export interface TopHeaderProps {
  layout: ShellLayout;
  activePath: string;
  drawerOpen: boolean;
  paletteKey: string;
  canShare: boolean;
  onMenu: () => void;
  onToggleNavTop: () => void;
  onOpenPalette: () => void;
  onCopyLink: () => void;
  onLogout?: () => void;
  profiles: Profile[];
  profileId: string;
  profileActions: ProfileActions;
}

export function TopHeader({
  layout,
  activePath,
  drawerOpen,
  paletteKey,
  canShare,
  onMenu,
  onToggleNavTop,
  onOpenPalette,
  onCopyLink,
  onLogout,
  profiles,
  profileId,
  profileActions,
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
      label="Principal"
      links={layout.topNav ? NAV_ITEMS.map((it) => ({ label: it.label, href: `#${it.path}`, current: isNavActive(it, activePath) })) : undefined}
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
          {layout.sidebarToggles && !layout.topNav && (
            <Button
              variant="secondary"
              size="icon"
              aria-label="Menu no topo"
              title="Menu no topo"
              aria-pressed={false}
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
              <span className="max-[1320px]:hidden">Link</span>
            </Button>
          )}
          <ProfileButton profiles={profiles} current={profileId} actions={profileActions} />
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
