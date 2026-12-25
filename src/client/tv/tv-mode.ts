/** Modo TV: liga sozinho em Smart TV e pode ser forçado nos Ajustes ou por `?tv=1` no endereço. */

export type TvPref = 'auto' | 'on' | 'off';
export const TV_KEY = 'nerd-watch:tv';

export const TV_PREFS: readonly { value: TvPref; label: string }[] = [
  { value: 'auto', label: 'Automático' },
  { value: 'on', label: 'Sempre ligado' },
  { value: 'off', label: 'Desligado' },
];

export const parseTvPref = (raw: string | null | undefined): TvPref => (raw === 'on' || raw === 'off' ? raw : 'auto');

/** "Tizen" sozinho não basta: relógio e celular antigos da Samsung também usam o nome. */
const TV_AGENT = /SMART-?TV|Tizen.*\bTV\b|Web0S|NetCast|HbbTV|BRAVIA|Android TV|GoogleTV|AFT[A-Z]/i;

export const isTvAgent = (userAgent: string): boolean => TV_AGENT.test(userAgent);

export const resolveTv = (pref: TvPref, userAgent: string): boolean => (pref === 'auto' ? isTvAgent(userAgent) : pref === 'on');

/** `?tv=1` liga e `?tv=0` desliga; outro valor não muda nada. */
export const tvPrefFromSearch = (search: string): TvPref | null => {
  const value = new URLSearchParams(search).get('tv');
  return value === '1' ? 'on' : value === '0' ? 'off' : null;
};

/** Só vale para esta carga quando o armazenamento está bloqueado. */
let memory: TvPref = 'auto';

export const getTvPref = (): TvPref => {
  try {
    return parseTvPref(localStorage.getItem(TV_KEY));
  } catch {
    return memory;
  }
};

const apply = (): void => {
  document.documentElement.toggleAttribute('data-tv', resolveTv(getTvPref(), navigator.userAgent));
};

export const setTvPref = (pref: TvPref): void => {
  memory = pref;
  try {
    localStorage.setItem(TV_KEY, pref);
  } catch {
    // modo privado: vale até recarregar
  }
  apply();
};

export const isTvMode = (): boolean => document.documentElement.hasAttribute('data-tv');

/** Antes da primeira pintura, como o tema: a TV não pode mostrar a tela pequena e depois crescer. */
export const installTvMode = (): void => {
  const forced = tvPrefFromSearch(location.search);
  if (forced) setTvPref(forced);
  else apply();
};
