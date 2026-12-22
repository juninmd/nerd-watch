import { getTelegramSettings } from './api/telegram.ts';
import { swapView } from './ui/effects.ts';
import { startPointerFx } from './ui/pointer-fx.ts';
import { openCommandPalette } from './app/command-palette.ts';
import { releaseTorrentPlayers } from './player/torrent-player.tsx';
import { paletteKeyLabel } from './app/shortcut-keys.ts';
import { navigate, onRouteChange, type Route } from './app/router.ts';
import { canonicalPath, preloadPages, resolveRoute } from './app/routes.tsx';
import { NOT_FOUND_LABEL, routeLabel, routeTitle } from './app/route-meta.ts';
import { isRevisit, readScroll, restoreWhenRendered, stampRoute, writeScroll } from './app/scroll-memory.ts';
import { parkPlayer, stopIfOnPage } from './player/player-dock.ts';
import { installShortcuts } from './app/shortcuts.ts';
import { installScrollChrome } from './app/scroll-chrome.ts';
import { readNavCompact, readNavTop, writeNavCompact, writeNavTop } from './app/nav-model.ts';
import { createShellStore } from './app/shell-store.ts';
import { commitShell, mountShell } from './app/shell.tsx';
import { loadErrorPage, notFoundPage } from './app/route-fallback.tsx';
import { getThemePref, installTheme, onThemeChange } from './app/theme.ts';
import { installSeason } from './app/season-store.ts';
import { logout } from './app/logout.ts';
import { health } from './api/index.ts';
import { rememberLoginHash, takeLoginHash, withLoginRedirect } from './app/auth-redirect.ts';
import { registerShellWorker } from './pwa/register.ts';
import { installDesktopBridge } from './platform/tauri.ts';
import { canShareAppLink, copyCurrentScreenLink } from './app/share-link.ts';
import { installWakeLock } from './player/wake-lock.ts';
import { installCardPointer } from './ui/card-pointer.ts';
import { installSpatialNav } from './ui/spatial-nav.ts';
import { DEFAULT_PROFILE, needsPicker, PROFILE_PICKED_KEY, type Profile, readProfile, withProfileHeader, writeProfile } from './app/profile.ts';
import { openProfilePicker, type ProfileActions } from './app/profiles-ui.tsx';
import { listProfiles } from './api/profiles.ts';
import { parseInvite } from './party/party-sync.ts';
import { mountPartyGuest } from './party/party-guest.tsx';

// Tema antes de tudo: sem clarão do tema errado na primeira pintura.
installTheme();
// Data comemorativa: marca `data-season` no <html> antes da primeira pintura.
installSeason();

// Desktop: frontend embutido, `/api` por IPC e links no navegador. No navegador não faz nada.
installDesktopBridge();

/**
 * Convite do "assistir junto" (`#/party/<sala>/<segredo>`): o convidado não tem acesso ao app, então a página monta só
 * a sala, sem a casca, sem o redirecionamento de login e sem as chamadas do início.
 */
const partyInvite = parseInvite(location.hash);

const bootApp = (): void => {

  // Volta para a rota que pediu login (link de vídeo com `?t=`), antes de o roteador ler o hash.
  try {
    const loginHash = takeLoginHash(sessionStorage);
    // `replaceState` não dispara um hashchange extra: o roteador lê o hash restaurado na primeira carga.
    if (loginHash) history.replaceState(null, '', loginHash);
  } catch {
    // sem sessionStorage: segue no início
  }

  // Sem ACCESS_TOKEN o servidor nunca responde 401, então este wrapper não muda nada no modo local.
  globalThis.fetch = withLoginRedirect(globalThis.fetch.bind(globalThis), location.href, (href) => {
    try {
      rememberLoginHash(sessionStorage, location.hash);
    } catch {
      // sem sessionStorage: o login continua, só perde o ponto de retorno
    }
    location.replace(href);
  }) as typeof fetch;

  // Perfil de quem assiste: vai em toda chamada `/api`. Perfil apagado em outro aparelho volta este para o principal.
  const localStore = ((): Storage | null => {
    try {
      return localStorage;
    } catch {
      return null;
    }
  })();
  const profileId = localStore ? readProfile(localStore) : DEFAULT_PROFILE;
  const markPicked = (): void => {
    try {
      sessionStorage.setItem(PROFILE_PICKED_KEY, '1');
    } catch {
      // sem sessionStorage: a pergunta volta na próxima recarga, nada além disso
    }
  };
  const switchProfile = (id: string): void => {
    if (localStore) writeProfile(localStore, id);
    markPicked();
    // Recarrega inteiro: cache de posições, player e telas abertas começam do zero para a outra pessoa.
    location.reload();
  };
  globalThis.fetch = withProfileHeader(globalThis.fetch.bind(globalThis), location.href, () => profileId, () => switchProfile(DEFAULT_PROFILE)) as typeof fetch;

  const app = document.getElementById('app');
  if (!app) throw new Error('#app não encontrado');

  const store = createShellStore({
    activePath: canonicalPath(location.hash.replace(/^#/, '').split('?')[0] || '/'),
    drawerOpen: false,
    compact: readNavCompact(),
    navTop: readNavTop(),
    theme: getThemePref(),
    showLogout: false,
    connected: null,
    account: null,
    profiles: [],
    profileId,
    page: null,
    routeKey: '',
  });

  const profileActions: ProfileActions = {
    switchTo: (id) => {
      if (id === store.get().profileId) {
        markPicked();
        return;
      }
      switchProfile(id);
    },
    refreshed: (profiles: Profile[]) => store.set({ profiles }),
  };

  const setDrawer = (open: boolean): void => {
    store.set({ drawerOpen: open });
  };

  mountShell(app, {
    store,
    paletteKey: paletteKeyLabel(navigator.platform),
    // No desktop não há origem web para um link abrir: o botão sairia da tela sem ter o que copiar.
    canShare: canShareAppLink(),
    actions: {
      navigate: (path) => {
        setDrawer(false);
        navigate(path);
      },
      toggleCompact: () => {
        const compact = !store.get().compact;
        writeNavCompact(compact);
        store.set({ compact });
      },
      toggleNavTop: () => {
        const navTop = !store.get().navTop;
        writeNavTop(navTop);
        store.set({ navTop });
      },
      setDrawer,
      logout: () => void logout(),
      openPalette: openCommandPalette,
      copyLink: copyCurrentScreenLink,
      profiles: profileActions,
    },
  });

  const viewEl = document.getElementById('view') as HTMLElement;

  onThemeChange(() => store.set({ theme: getThemePref() }));

  // "Sair" só aparece quando o servidor exige token (sem token não há sessão para encerrar).
  void health()
    .then((h) => store.set({ showLogout: h.accessEnabled }))
    .catch(() => undefined);

  /**
   * Status do Telegram na barra superior. Leitura barata (sem falar com o Telegram); a verificação real fica em Conexões.
   * Outras telas avisam com `window.dispatchEvent(new Event('nw:connection-changed'))` depois de entrar/sair do Telegram. */
  const refreshConnectionPill = (): void => {
    getTelegramSettings()
      .then((s) => store.set({ connected: s.personalConfigured, account: s.personalAccount }))
      .catch(() => store.set({ connected: null, account: null }));
  };
  window.addEventListener('nw:connection-changed', refreshConnectionPill);
  refreshConnectionPill();

  /** Perfis da casa: com mais de uma pessoa, pergunta quem está assistindo uma vez por sessão do navegador. */
  void listProfiles()
    .then(({ items }) => {
      store.set({ profiles: items });
      let picked = false;
      try {
        picked = sessionStorage.getItem(PROFILE_PICKED_KEY) === '1';
      } catch {
        picked = false;
      }
      if (needsPicker(items, picked)) {
        markPicked();
        openProfilePicker(items, profileId, profileActions);
      }
    })
    .catch(() => undefined);

  installShortcuts();
  installWakeLock();
  installScrollChrome();
  installCardPointer();
  installSpatialNav();

  const announcerEl = document.getElementById("route-announcer") as HTMLElement;
  let currentKey: string | null = null;
  let stopRestore: (() => void) | null = null;
  /** Só a navegação mais recente desenha: um chunk que chega atrasado não pisa na tela que o usuário já abriu. */
  let navSeq = 0;

  /** Depois de trocar de tela o foco vai ao título da página, e o nome da rota é anunciado a leitores de tela. */
  const focusRouteHeading = (label: string) => {
    const heading = viewEl.querySelector<HTMLElement>("h1");
    if (heading) heading.tabIndex = -1;
    (heading ?? viewEl).focus({ preventScroll: true });
    announcerEl.textContent = label;
  };

  const dispatch = async (route: Route, key: string, revisit: boolean): Promise<void> => {
    const seq = ++navSeq;
    setDrawer(false);
    const path = canonicalPath(route.path);
    const match = resolveRoute(path);
    // Fecha torrents (e mata os pollers) da tela anterior antes de trocar de view.
    releaseTorrentPlayers();
    // O vídeo só sobrevive fora da tela de reprodução se o usuário minimizou; senão encerra (e guarda a posição).
    parkPlayer();
    if (match?.def.id !== "watch") stopIfOnPage();
    // Endereço que parece de uma tela mas não abre nenhuma (parâmetro inválido) não pode levar o nome dela.
    const label = match ? routeLabel(path, route.query) : NOT_FOUND_LABEL;
    document.title = match ? routeTitle(path, route.query) : `${NOT_FOUND_LABEL} · nerd-watch`;

    const page = match ? await match.def.open(match.params).catch(() => loadErrorPage) : notFoundPage;
    if (seq !== navSeq) return;

    await swapView(() => {
      // O menu muda junto com a tela, dentro da transição: é o que faz o destaque deslizar de um item ao outro.
      commitShell(store, { activePath: path, page: page(route.query), routeKey: key });
      focusRouteHeading(label);
      if (revisit) stopRestore = restoreWhenRendered(viewEl, readScroll(key));
      else window.scrollTo(0, 0);
    }, { direction: revisit ? "back" : "forward" });
  };

  let firstRoute = true;

  onRouteChange((route) => {
    const key = location.hash.replace(/^#/, "") || "/";
    const revisit = isRevisit(history.state, key);
    if (currentKey !== null) writeScroll(currentKey, window.scrollY);
    stampRoute(key, currentKey !== null);
    currentKey = key;
    stopRestore?.();
    stopRestore = null;
    void dispatch(route, key, revisit).then(() => {
      if (!firstRoute) return;
      firstRoute = false;
      // Com a primeira tela no ar, o tempo ocioso baixa as outras: navegar depois não espera a rede.
      (window.requestIdleCallback ?? ((fn: () => void) => setTimeout(fn, 1200)))(() => void preloadPages());
    });
  });

  startPointerFx();
  void registerShellWorker();
};

const root = document.getElementById('app');
if (partyInvite && root) mountPartyGuest(root, partyInvite);
else bootApp();
