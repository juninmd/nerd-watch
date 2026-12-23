/**
 * Casca do app: barra do topo, tela atual, barra inferior do celular, player minimizado e camadas (avisos, diálogos).
 * A tela vem do store (`page`); `main.ts` resolve a rota e faz a troca dentro da transição. O que aparece em cada
 * largura é decidido no CSS (styles/shell.css): a casca não mede a janela.
 */
import { ToastProvider } from '@juninmd/sonido';
import { Fragment, useSyncExternalStore } from 'react';
import { KidsLocked, kidsLockedPath } from './kids-lock.tsx';
import { activeProfile } from './profile.ts';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { PartyDock } from '../party/party-host.tsx';
import { PlayerDock } from '../player/player-dock-bar.tsx';
import { OverlayHost } from '../ui/overlay.tsx';
import { ToastBridge } from '../ui/toast-bridge.tsx';
import type { ProfileActions } from './profiles-ui.tsx';
import { OfflineBanner } from './route-fallback.tsx';
import { SeasonFx } from './season-fx.tsx';
import { SectionTabs } from './section-tabs.tsx';
import type { ShellStore } from './shell-store.ts';
import { TabBar } from './tab-bar.tsx';
import { Topbar } from './topbar.tsx';

export interface ShellActions {
  openSettings: () => void;
  openShortcuts: () => void;
  openPalette: () => void;
  logout: () => void;
  copyLink: () => void;
  profiles: ProfileActions;
}

export interface ShellOptions {
  store: ShellStore;
  actions: ShellActions;
  paletteKey: string;
  canShare: boolean;
}

function Shell({ store, actions, paletteKey, canShare }: ShellOptions) {
  const s = useSyncExternalStore(store.subscribe, store.get);
  const locked = activeProfile(s.profiles, s.profileId)?.kids === true && kidsLockedPath(s.activePath);
  return (
    <ToastProvider>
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
      <Topbar
        activePath={s.activePath}
        paletteKey={paletteKey}
        onOpenPalette={actions.openPalette}
        profiles={s.profiles}
        profileId={s.profileId}
        profileActions={actions.profiles}
        onSettings={actions.openSettings}
        onShortcuts={actions.openShortcuts}
        onCopyLink={canShare ? actions.copyLink : undefined}
        onLogout={s.showLogout ? actions.logout : undefined}
      />
      <OfflineBanner />
      <main id="view" tabIndex={-1}>
        <SectionTabs activePath={s.activePath} />
        <Fragment key={s.routeKey}>{locked ? <KidsLocked /> : s.page}</Fragment>
      </main>
      <div id="route-announcer" aria-live="polite" className="sr-only" />
      <TabBar activePath={s.activePath} />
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

/** Aplica uma mudança no store já desenhada: precisa ser síncrona dentro da transição de tela (item atual do menu). */
export const commitShell = (store: ShellStore, patch: Parameters<ShellStore['set']>[0]): void => {
  flushSync(() => store.set(patch));
};
