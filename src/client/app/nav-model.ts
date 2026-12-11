import type { IconName } from '../ui/icons.ts';

/**
 * Modelo do menu lateral: grupos por intenção, itens, atalhos e qual item está ativo. Sem DOM, para
 * testar direto (tests/client/nav-model.test.ts). `app/shell.tsx` só desenha o que sai daqui.
 */
export interface NavItem {
  path: string;
  label: string;
  icon: IconName;
  /** Letra do atalho "g + letra" (o mesmo mapa vive em shortcut-keys.ts). */
  key: string;
  /** Rótulo curto para a barra de abas quando o nome completo não cabe. */
  shortLabel?: string;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

/**
 * Seis destinos no menu. Telas irmãs (Listas, Diário, Conexões…) viraram abas dentro do destino: o menu diz
 * "onde estou", as abas dizem "qual parte". Os caminhos antigos continuam valendo, só ganharam uma família.
 */
export const NAV_GROUPS: readonly NavGroup[] = [
  {
    label: 'Meu espaço',
    items: [
      { path: '/', label: 'Início', icon: 'home', key: 'h' },
      { path: '/library', label: 'Biblioteca', icon: 'library', key: 'b' },
      { path: '/agenda', label: 'Agenda', icon: 'calendar', key: 'a' },
    ],
  },
  {
    label: 'Descobrir',
    items: [
      { path: '/search', label: 'Explorar', icon: 'search', key: 's' },
      { path: '/telegram', label: 'Canais', icon: 'send', key: 't' },
    ],
  },
  {
    label: 'Sistema',
    items: [{ path: '/settings', label: 'Ajustes', icon: 'sliders', key: 'j' }],
  },
];

export const NAV_ITEMS: readonly NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

export interface SectionTab {
  path: string;
  label: string;
  /** Letra do atalho "g + letra" desta aba (o destino do menu usa a dele). */
  key?: string;
}

/** Abas de cada destino do menu, na ordem em que aparecem. */
export const SECTIONS: Readonly<Record<string, { label: string; tabs: readonly SectionTab[] }>> = {
  '/library': {
    label: 'Biblioteca',
    tabs: [
      { path: '/library', label: 'Títulos' },
      { path: '/lists', label: 'Listas', key: 'l' },
      { path: '/diary', label: 'Diário', key: 'r' },
      { path: '/stats', label: 'Estatísticas', key: 'e' },
    ],
  },
  '/search': {
    label: 'Explorar',
    tabs: [
      { path: '/search', label: 'Buscar' },
      { path: '/descobrir', label: 'Catálogos', key: 'u' },
      { path: '/public-domain', label: 'Domínio público', key: 'p' },
    ],
  },
  '/settings': {
    label: 'Ajustes',
    tabs: [
      { path: '/settings', label: 'Geral' },
      { path: '/connections', label: 'Conexões', key: 'c' },
      { path: '/addons', label: 'Addons', key: 'o' },
      { path: '/credentials', label: 'Credenciais', key: 'k' },
      { path: '/data', label: 'Dados', key: 'd' },
    ],
  },
};

const underPath = (path: string, base: string): boolean => path === base || path.startsWith(`${base}/`);

/** Família de cada destino: caminhos (e filhos) que acendem o item do menu. */
const FAMILY: Readonly<Record<string, readonly string[]>> = {
  '/': [],
  '/library': ['/library', '/title', '/lists', '/diary', '/stats'],
  '/agenda': ['/agenda'],
  '/search': ['/search', '/descobrir', '/public-domain', '/commons', '/nasa', '/peertube', '/person'],
  '/telegram': ['/telegram', '/watch', '/play'],
  '/settings': ['/settings', '/connections', '/credentials', '/data'],
};

export const isNavActive = (item: Pick<NavItem, 'path'>, activePath: string): boolean => {
  if (item.path === '/') return activePath === '/';
  // "/addons" exato é configuração; "/addons/<id>" é navegar no catálogo do addon.
  if (activePath === '/addons') return item.path === '/settings';
  if (activePath.startsWith('/addons/')) return item.path === '/search';
  return (FAMILY[item.path] ?? [item.path]).some((base) => underPath(activePath, base));
};

/** Abas do destino que contém a tela atual; `null` quando a tela não tem irmãs (ficha de título, player…). */
export const sectionFor = (activePath: string): { label: string; tabs: readonly SectionTab[]; active: string } | null => {
  if (activePath.startsWith('/addons/')) return null;
  for (const section of Object.values(SECTIONS)) {
    const tab = section.tabs.find((t) => underPath(activePath, t.path));
    if (tab) return { ...section, active: tab.path };
  }
  return null;
};

/**
 * Abas da barra inferior no celular: quatro destinos cabem com alvo de toque confortável; Canais e Ajustes
 * ficam em "Mais", que abre a gaveta completa.
 */
const MOBILE_TAB_PATHS = ['/', '/search', '/library', '/agenda'] as const;

export const MOBILE_TABS: readonly NavItem[] = MOBILE_TAB_PATHS.map(
  (path) => NAV_ITEMS.find((item) => item.path === path) as NavItem,
);

/** Todo destino alcançável por "g + letra": os do menu e os das abas, com a tela a que levam. */
export const GO_TARGETS: readonly { key: string; path: string; label: string }[] = [
  ...NAV_ITEMS.map((i) => ({ key: i.key, path: i.path, label: i.label })),
  ...Object.values(SECTIONS).flatMap((s) =>
    s.tabs.flatMap((t) => (t.key ? [{ key: t.key, path: t.path, label: `${s.label}: ${t.label}` }] : [])),
  ),
];

/** Atalhos "g + letra" derivados do menu e das abas, mais os apelidos antigos (`g i` = Início, `g x` = Conexões). */
export const goKeys = (): Record<string, string> => {
  const keys: Record<string, string> = { i: '/', x: '/connections' };
  for (const target of GO_TARGETS) keys[target.key] = target.path;
  return keys;
};

const COMPACT_KEY = 'nw:nav-compact';

/** Preferência de menu compacto (só ícones). Sem localStorage (modo privado), vale só a sessão. */
export const readNavCompact = (storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): boolean => {
  try {
    return storage?.getItem(COMPACT_KEY) === '1';
  } catch {
    return false;
  }
};

export const writeNavCompact = (
  value: boolean,
  storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage,
): void => {
  try {
    storage?.setItem(COMPACT_KEY, value ? '1' : '0');
  } catch {
    /* preferência dura só a sessão */
  }
};

const TOP_KEY = 'nw:nav-top';

/** Navegação no topo (padrão) ou menu lateral. Sem localStorage (modo privado), vale só a sessão. */
export const readNavTop = (storage: Pick<Storage, 'getItem'> | undefined = globalThis.localStorage): boolean => {
  try {
    return storage?.getItem(TOP_KEY) !== '0';
  } catch {
    return true;
  }
};

export const writeNavTop = (
  value: boolean,
  storage: Pick<Storage, 'setItem'> | undefined = globalThis.localStorage,
): void => {
  try {
    storage?.setItem(TOP_KEY, value ? '1' : '0');
  } catch {
    /* preferência dura só a sessão */
  }
};
