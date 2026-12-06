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
  drawer: boolean;
  topLinks: boolean;
  menuButton: boolean;
  tabs: boolean;
}

export const shellLayout = ({ narrow, navTop, drawerOpen, compact, immersive }: ShellLayoutInput): ShellLayout => ({
  sidebar: !narrow && !navTop,
  sidebarCompact: !narrow && compact,
  sidebarToggles: !narrow,
  drawer: narrow && drawerOpen,
  topLinks: !narrow && navTop,
  menuButton: narrow,
  tabs: narrow && !immersive,
});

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
/** Faixa fixa do rodapé que hospeda o Dock do Sonido no celular. */
export const DOCK_WRAP: CSSProperties = {
  position: 'fixed',
  insetInline: 0,
  insetBlockEnd: 0,
  zIndex: 20,
  display: 'flex',
  justifyContent: 'center',
  paddingBlockEnd: 'env(safe-area-inset-bottom)',
  pointerEvents: 'none',
};
export const TABBAR: CSSProperties = {
  position: 'fixed',
  insetInline: 0,
  insetBlockEnd: 0,
  zIndex: 20,
  display: 'flex',
  justifyContent: 'space-around',
  background: 'var(--sn-color-surface)',
  borderTop: '1px solid var(--sn-color-border-soft)',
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
