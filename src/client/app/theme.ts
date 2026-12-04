import { SONIDO_THEMES, type ThemeOption } from '@juninmd/sonido';

/** Tema do app: qualquer tema do Sonido (padrão Sala escura) ou "sistema". A lógica pura fica separada do DOM para ser testável. */
export type Theme = string;
export type ThemePref = string;

export const THEME_KEY = 'nerd-watch:theme';
export const DEFAULT_THEME = 'sala-escura';
export const LIGHT_THEME = 'light';
export const SYSTEM_PREF = 'system';

/** Sala escura é a paleta do Nerd Watch. Os outros temas vêm do Sonido. */
export const THEME_OPTIONS: ThemeOption[] = [
  { id: SYSTEM_PREF, label: 'Sistema', swatch: ['#0e0b14', '#a78bfa', '#f3f3f8'] },
  { id: DEFAULT_THEME, label: 'Sala escura', swatch: ['#0e0b14', '#a78bfa', '#f6f1fb'] },
  ...SONIDO_THEMES,
];
export const THEME_PREFS: readonly ThemePref[] = THEME_OPTIONS.map((t) => t.id);
export const THEME_LABEL: Record<string, string> = Object.fromEntries(THEME_OPTIONS.map((t) => [t.id, t.label]));
/** Cor da barra do navegador (PWA/mobile): o fundo de cada tema, primeira cor da amostra. */
export const themeColor = (theme: Theme): string => THEME_OPTIONS.find((t) => t.id === theme)?.swatch[0] ?? '#0e0b14';

export const parseThemePref = (raw: string | null | undefined): ThemePref => (raw && THEME_PREFS.includes(raw) ? raw : DEFAULT_THEME);

export const resolveTheme = (pref: ThemePref, systemDark: boolean): Theme => (pref === SYSTEM_PREF ? (systemDark ? DEFAULT_THEME : LIGHT_THEME) : pref);

/** Ciclo do atalho "v": sistema → cada tema do Sonido → sistema. */
export const nextThemePref = (pref: ThemePref): ThemePref => THEME_PREFS[(THEME_PREFS.indexOf(pref) + 1) % THEME_PREFS.length] as ThemePref;

type Listener = (pref: ThemePref) => void;
const listeners = new Set<Listener>();

export const getThemePref = (): ThemePref => {
  try {
    return parseThemePref(localStorage.getItem(THEME_KEY));
  } catch {
    return DEFAULT_THEME;
  }
};

const systemQuery = (): MediaQueryList => window.matchMedia('(prefers-color-scheme: dark)');

const apply = (pref: ThemePref): void => {
  const theme = resolveTheme(pref, systemQuery().matches);
  const root = document.documentElement;
  root.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColor(theme));
};

export const setThemePref = (pref: ThemePref): void => {
  try {
    localStorage.setItem(THEME_KEY, pref);
  } catch {
    /* modo privado: o tema vale só nesta sessão */
  }
  apply(pref);
  for (const l of listeners) l(pref);
};

export const onThemeChange = (fn: Listener): (() => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

/** Aplica o tema salvo e acompanha o sistema quando a preferência é "Sistema". */
export const installTheme = (): void => {
  apply(getThemePref());
  systemQuery().addEventListener('change', () => {
    if (getThemePref() === 'system') apply('system');
  });
};
