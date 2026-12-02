/** Barra superior da casca: marca, links no modo "topo", busca, menu do celular e ações. */
import { Button, Kbd, Stack, Text } from '@juninmd/sonido';
import type { CSSProperties } from 'react';
import { Icon } from '../ui/icon.tsx';
import { isNavActive, NAV_ITEMS } from './nav-model.ts';
import type { ShellLayout } from './shell-layout.ts';

const HEADER: CSSProperties = { padding: 'var(--sn-space-3) var(--sn-space-4)' };
const BRAND: CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 'var(--sn-space-2)', color: 'inherit', textDecoration: 'none' };
const PUSH_END: CSSProperties = { marginInlineStart: 'auto' };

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
  return (
    <Stack as="header" direction="row" align="center" gap="sm" wrap style={HEADER}>
      <a href="#/" aria-label="nerd-watch, início" style={BRAND}>
        <Icon name="film" />
        <Text as="span" weight="strong">
          nerd-watch
        </Text>
      </a>
      {layout.topLinks && (
        <nav aria-label="Principal">
          <Stack direction="row" gap="xs" wrap>
            {NAV_ITEMS.map((it) => {
              const on = isNavActive(it, activePath);
              return (
                <Button
                  key={it.path}
                  size="sm"
                  variant={on ? 'secondary' : 'ghost'}
                  href={`#${it.path}`}
                  aria-current={on ? 'page' : undefined}
                >
                  {it.label}
                </Button>
              );
            })}
          </Stack>
        </nav>
      )}
      <Stack direction="row" gap="sm" align="center" wrap style={PUSH_END}>
        {layout.menuButton && (
          <Button
            variant="secondary"
            size="icon"
            aria-controls="sidebar"
            aria-expanded={drawerOpen}
            aria-label="Abrir menu"
            onClick={onMenu}
          >
            <Icon name="menu" />
          </Button>
        )}
        <Button
          variant="secondary"
          aria-haspopup="dialog"
          iconStart={<Icon name="search" />}
          iconEnd={<Kbd>{paletteKey}</Kbd>}
          onClick={onOpenPalette}
        >
          Buscar títulos, canais e ações…
        </Button>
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
      </Stack>
    </Stack>
  );
}
