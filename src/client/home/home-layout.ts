import { type OrderPrefs, strings, visibleBoards } from '../addons/catalog-prefs.ts';

/** Seções do Início que a pessoa pode reordenar ou esconder; o destaque fica sempre no topo. */
// Conteúdo primeiro: abrir o app e cair num painel de números esconde o que a pessoa quer ver (o próximo
// episódio). O resumo e a saúde das fontes continuam disponíveis, no fim da página, e a ordem é editável.
export const HOME_SECTIONS = [
  { key: 'resume', label: 'Continuar assistindo' },
  { key: 'short', label: 'Para ver em menos de 1h30' },
  { key: 'topmovies', label: 'Top 10 filmes' },
  { key: 'topshows', label: 'Top 10 séries' },
  { key: 'watching', label: 'Em andamento' },
  { key: 'upnext', label: 'Próximos episódios' },
  { key: 'soon', label: 'Hoje e amanhã' },
  { key: 'foryou', label: 'Para você' },
  { key: 'channels', label: 'Novo nos canais' },
  { key: 'addons', label: 'Dos seus addons' },
  { key: 'public', label: 'Domínio público' },
  { key: 'top', label: 'Seu top 10 do ano' },
  { key: 'year', label: 'Seu ano' },
  { key: 'status', label: 'Resumo e fontes' },
] as const;

export type HomeSection = (typeof HOME_SECTIONS)[number];
export type HomeSectionKey = HomeSection['key'];

const KEY = 'nw.home.sections';

export const readHomeLayout = (): OrderPrefs => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<OrderPrefs> | null;
    if (!v || typeof v !== 'object') return { order: [], hidden: [] };
    return { order: strings(v.order), hidden: strings(v.hidden) };
  } catch {
    return { order: [], hidden: [] };
  }
};

export const saveHomeLayout = (p: OrderPrefs): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // Sem storage: a escolha vale só nesta visita.
  }
};

/** Seções visíveis na ordem escolhida; seções novas entram na posição padrão. */
export const homeSectionOrder = (prefs: OrderPrefs): HomeSectionKey[] =>
  visibleBoards(HOME_SECTIONS, prefs).map((s) => s.key);
