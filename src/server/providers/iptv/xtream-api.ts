import { SourceError } from '../sources/types.ts';
import { fetchJson, MAX_CHANNELS } from './api.ts';
import type { IptvEntry } from './m3u.ts';
import { apiUrl, categoryNames, countByCategory, parseCategories, parseStatus, toEntries, type XtreamCategory, type XtreamKind, type XtreamLogin, type XtreamStatus } from './xtream.ts';

const ACTIONS: Record<XtreamKind, { streams: string; categories: string }> = {
  live: { streams: 'get_live_streams', categories: 'get_live_categories' },
  vod: { streams: 'get_vod_streams', categories: 'get_vod_categories' },
};

export interface XtreamProbe {
  status: XtreamStatus;
  live: { categories: XtreamCategory[]; total: number };
  vod: { categories: XtreamCategory[]; total: number; unplayable: number };
}

/** Falha de auth derruba o teste inteiro; falha só de uma seção (painel sem filmes) deixa a seção vazia. */
const optional = async <T>(run: () => Promise<T>, empty: T): Promise<T> => {
  try {
    return await run();
  } catch (err) {
    if (err instanceof SourceError && err.status === 400) throw err;
    return empty;
  }
};

export const checkLogin = async (login: XtreamLogin): Promise<XtreamStatus> => parseStatus(await fetchJson(apiUrl(login)));

const section = async (login: XtreamLogin, kind: XtreamKind) => {
  const streams = await fetchJson(apiUrl(login, ACTIONS[kind].streams));
  const counts = countByCategory(kind, streams);
  const categories = parseCategories(await fetchJson(apiUrl(login, ACTIONS[kind].categories)), counts);
  const total = categories.reduce((sum, c) => sum + c.count, 0);
  return { categories, total, unplayable: kind === 'vod' && Array.isArray(streams) ? Math.max(0, streams.length - total) : 0 };
};

/** "Testar conexão": confere usuário e senha, mostra validade e quantos canais/filmes há em cada categoria. */
export const probeXtream = async (login: XtreamLogin): Promise<XtreamProbe> => {
  const status = await checkLogin(login);
  const live = await optional(() => section(login, 'live'), { categories: [], total: 0, unplayable: 0 });
  const vod = await optional(() => section(login, 'vod'), { categories: [], total: 0, unplayable: 0 });
  return { status, live: { categories: live.categories, total: live.total }, vod: { categories: vod.categories, total: vod.total, unplayable: vod.unplayable } };
};

/** Itens do canal: só as categorias escolhidas (`null` = todas), com o nome da categoria na segunda linha. */
export const listXtream = async (login: XtreamLogin, kind: XtreamKind, categoryIds: string[] | null): Promise<IptvEntry[]> => {
  const streams = await fetchJson(apiUrl(login, ACTIONS[kind].streams));
  const names = categoryNames(await optional(() => fetchJson(apiUrl(login, ACTIONS[kind].categories)), []));
  const wanted = categoryIds ? new Set(categoryIds) : null;
  const { entries } = toEntries(kind, login, streams, names, wanted);
  if (entries.length === 0) throw new SourceError('nenhum item nas categorias escolhidas', 400);
  return entries.slice(0, MAX_CHANNELS);
};
