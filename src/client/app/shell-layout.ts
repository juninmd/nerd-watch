/**
 * Decisões de layout da casca, sem DOM: o que aparece em cada largura e modo. `shell.tsx` só desenha o resultado.
 * Testado em tests/client/shell-layout.test.ts; sem CSS, esta tabela é a única regra de responsividade.
 */
import type { CSSProperties } from 'react';

export const NARROW_QUERY = '(max-width: 860px)';

export interface ShellLayoutInput {
  /** Celular e tablet em pé: menu vira gaveta e a navegação vai para as abas de baixo. */
  narrow: boolean;
  navTop: boolean;
  drawerOpen: boolean;
  compact: boolean;
  /** Player e reprodução ocupam a tela toda: a barra de abas sairia por cima dos controles. */
  immersive: boolean;
}

export interface ShellLayout {
  sidebar: boolean;
  sidebarCompact: boolean;
  sidebarToggles: boolean;
  scrim: boolean;
  topLinks: boolean;
  menuButton: boolean;
  tabs: boolean;
}

export const shellLayout = ({ narrow, navTop, drawerOpen, compact, immersive }: ShellLayoutInput): ShellLayout => ({
  sidebar: narrow ? drawerOpen : !navTop,
  sidebarCompact: !narrow && compact,
  sidebarToggles: !narrow,
  scrim: narrow && drawerOpen,
  topLinks: !narrow && navTop,
  menuButton: narrow,
  tabs: narrow && !immersive,
});

export const ASIDE_DESKTOP: CSSProperties = { position: 'sticky', top: 0, height: '100dvh', alignSelf: 'flex-start', overflowY: 'auto' };
export const ASIDE_DRAWER: CSSProperties = { position: 'fixed', insetBlock: 0, insetInlineStart: 0, zIndex: 40, overflowY: 'auto' };
export const SCRIM: CSSProperties = { position: 'fixed', inset: 0, zIndex: 30, background: 'rgb(0 0 0 / 0.45)' };
/** Texto só para leitor de tela: fica fora da tela sem depender de folha de estilo. */
export const SR_ONLY: CSSProperties = {
  position: 'absolute',
  width: 1,
  height: 1,
  margin: -1,
  padding: 0,
  overflow: 'hidden',
  clip: 'rect(0 0 0 0)',
  whiteSpace: 'nowrap',
  border: 0,
};
export const MAIN_COLUMN: CSSProperties = { flex: '1 1 0', minWidth: 0 };
export const TABBAR: CSSProperties = {
  position: 'fixed',
  insetInline: 0,
  insetBlockEnd: 0,
  zIndex: 20,
  display: 'flex',
  justifyContent: 'space-around',
  // Vidro: o conteúdo rola por baixo, desfocado.
  background: 'var(--sn-glass-fill), color-mix(in srgb, var(--sn-color-bg) 60%, transparent)',
  backdropFilter: 'blur(var(--sn-blur)) saturate(160%)',
  WebkitBackdropFilter: 'blur(var(--sn-blur)) saturate(160%)',
  borderTop: '1px solid var(--sn-glass-edge)',
  paddingBlockEnd: 'env(safe-area-inset-bottom)',
};
export const TAB_ITEM: CSSProperties = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: 2,
  minHeight: 56,
  padding: '6px 4px',
  color: 'var(--sn-color-text-dim)',
  fontSize: 'var(--sn-text-xs)',
  textDecoration: 'none',
};
