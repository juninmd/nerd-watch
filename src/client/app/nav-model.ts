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

export const NAV_GROUPS: readonly NavGroup[] = [
  {
    label: 'Assistir',
    items: [
      { path: '/', label: 'Início', icon: 'home', key: 'h' },
      { path: '/library', label: 'Biblioteca', icon: 'library', key: 'b' },
      { path: '/lists', label: 'Listas', icon: 'bookmark', key: 'l' },
      { path: '/agenda', label: 'Agenda', icon: 'calendar', key: 'a' },
      { path: '/stats', label: 'Estatísticas', icon: 'chart', key: 'e' },
      { path: '/diary', label: 'Diário', icon: 'clock', key: 'r' },
    ],
  },
  {
    label: 'Descobrir',
    items: [
      { path: '/search', label: 'Buscar títulos', shortLabel: 'Buscar', icon: 'search', key: 's' },
      { path: '/descobrir', label: 'Catálogos dos addons', icon: 'grid', key: 'u' },
      { path: '/public-domain', label: 'Domínio público', icon: 'film', key: 'p' },
    ],
  },
  {
    label: 'Fontes de vídeo',
    items: [
      { path: '/telegram', label: 'Canais e player', icon: 'send', key: 't' },
      { path: '/connections', label: 'Conexões', icon: 'plug', key: 'c' },
      { path: '/addons', label: 'Addons Stremio', icon: 'puzzle', key: 'o' },
    ],
  },
  {
    label: 'Conta e dados',
    items: [
      { path: '/data', label: 'Importar e backup', icon: 'database', key: 'd' },
      { path: '/credentials', label: 'Credenciais', icon: 'key', key: 'k' },
      { path: '/settings', label: 'Ajustes e avisos', icon: 'sliders', key: 'j' },
    ],
  },
];

export const NAV_ITEMS: readonly NavItem[] = NAV_GROUPS.flatMap((g) => g.items);

/**
 * Abas da barra inferior no celular. Quatro destinos cabem com alvo de toque confortável; o resto
 * (Listas, Estatísticas, Conexões…) fica em "Mais", que abre a gaveta completa. A ordem é a de uso.
 */
const MOBILE_TAB_PATHS = ['/', '/search', '/library', '/agenda'] as const;

export const MOBILE_TABS: readonly NavItem[] = MOBILE_TAB_PATHS.map(
  (path) => NAV_ITEMS.find((item) => item.path === path) as NavItem,
);

/** Telas filhas contam como o item da família: título abre a partir da Biblioteca, player a partir de Canais. */
export const isNavActive = (item: Pick<NavItem, 'path'>, activePath: string): boolean => {
  if (item.path === '/') return activePath === '/';
  if (item.path === '/library') return activePath.startsWith('/library') || activePath.startsWith('/title/');
  if (item.path === '/telegram') return activePath.startsWith('/telegram') || activePath.startsWith('/watch');
  return activePath === item.path || activePath.startsWith(`${item.path}/`);
};

/** Atalhos "g + letra" derivados do menu, mais os apelidos antigos (`g i` = Início, `g x` = Conexões). */
export const goKeys = (): Record<string, string> => {
  const keys: Record<string, string> = { i: '/', x: '/connections' };
  for (const item of NAV_ITEMS) keys[item.key] = item.path;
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
