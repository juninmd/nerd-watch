import type { IconName } from '../ui/icons.ts';

/**
 * Modelo da navegação: destinos, abas de cada destino, atalhos e qual item está ativo. Sem DOM, para testar direto
 * (tests/client/nav-model.test.ts). `topbar.tsx`, `tab-bar.tsx` e `section-tabs.tsx` só desenham o que sai daqui.
 */
export interface NavItem {
  path: string;
  label: string;
  icon: IconName;
  /** Letra do atalho "g + letra" (o mesmo mapa vive em shortcut-keys.ts). */
  key: string;
}

/**
 * Destinos do dia a dia, na mesma ordem no topo e na barra do celular. Telas irmãs (Listas, Diário, Conexões…) são
 * abas dentro do destino: a navegação diz "onde estou", as abas dizem "qual parte".
 */
export const PRIMARY_NAV: readonly NavItem[] = [
  { path: '/', label: 'Início', icon: 'home', key: 'h' },
  { path: '/search', label: 'Explorar', icon: 'search', key: 's' },
  { path: '/library', label: 'Biblioteca', icon: 'library', key: 'b' },
  { path: '/agenda', label: 'Agenda', icon: 'calendar', key: 'a' },
  { path: '/telegram', label: 'Canais', icon: 'send', key: 't' },
];

/** Ajustes não é lugar de assistir: mora no menu da conta, com atalho e abas próprias. */
export const NAV_ITEMS: readonly NavItem[] = [
  ...PRIMARY_NAV,
  { path: '/settings', label: 'Ajustes', icon: 'sliders', key: 'j' },
];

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
      { path: '/sessao', label: 'Sessão' },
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
  '/library': ['/library', '/title', '/play', '/lists', '/diary', '/stats', '/sessao'],
  '/agenda': ['/agenda'],
  '/search': ['/search', '/descobrir', '/public-domain', '/commons', '/nasa', '/peertube', '/person'],
  '/telegram': ['/telegram', '/watch'],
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
