import { normalizeTag, parseTagInput } from '../../shared/tags.ts';
import { strings } from '../addons/catalog-prefs.ts';

/**
 * O que a pessoa não quer ver em Descobrir e nas estreias da Agenda (o "filtros" do Simkl V2): gêneros e tipos
 * de catálogo. Preferência do navegador, como os outros filtros de tela. Núcleo puro.
 */
export interface HideRules {
  genres: string[];
  types: string[];
}

/** Tipos do protocolo do Stremio que os catálogos usam. */
export const HIDE_TYPES = [
  { key: 'movie', label: 'Filmes' },
  { key: 'series', label: 'Séries' },
  { key: 'anime', label: 'Animes' },
  { key: 'tv', label: 'Canais de TV' },
  { key: 'channel', label: 'Canais' },
] as const;

const KEY = 'nw.hide.rules';
const EMPTY: HideRules = { genres: [], types: [] };

export const readHideRules = (): HideRules => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<HideRules> | null;
    if (!v || typeof v !== 'object') return EMPTY;
    return { genres: parseTagInput(strings(v.genres).join(',')), types: strings(v.types) };
  } catch {
    return EMPTY;
  }
};

export const saveHideRules = (r: HideRules): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify(r));
  } catch {
    // Sem storage: vale só nesta visita.
  }
};

/** Gênero comparado sem caixa nem espaço extra ("Reality" = "reality "). */
export const hasHiddenGenre = (genres: readonly string[] | undefined, rules: HideRules): boolean =>
  !!genres?.some((g) => rules.genres.includes(normalizeTag(g)));

export const isHiddenType = (type: string, rules: HideRules): boolean => rules.types.includes(type);
