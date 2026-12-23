import { SEARCH_SOURCES, type SearchResponse, type SearchResultDto, type SearchSource } from '../api/catalog.ts';

/** Busca que chega aos pedaços: o que já respondeu, o que falta e se a TMDB está ligada. Sem DOM. */
export interface SearchProgress {
  parts: Partial<Record<SearchSource, SearchResponse>>;
  pending: SearchSource[];
  failed: SearchSource[];
}

export const startProgress = (): SearchProgress => ({ parts: {}, pending: [...SEARCH_SOURCES], failed: [] });

export const addPart = (p: SearchProgress, source: SearchSource, res: SearchResponse | null): SearchProgress => ({
  parts: res ? { ...p.parts, [source]: res } : p.parts,
  pending: p.pending.filter((s) => s !== source),
  failed: res ? p.failed : [...p.failed, source],
});

const fold = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();

/**
 * O mesmo título vindo de duas fontes (TVmaze e AniList trazem "Rick and Morty: The Anime") aparece uma vez só,
 * na fonte que respondeu primeiro na ordem fixa. A chave é nome sem acento/pontuação + ano + tipo; sem ano
 * não há como separar refilmagens, então nada é fundido. Domínio público (Archive) nunca é fundido com catálogo.
 */
export const dedupeResults = (results: readonly SearchResultDto[]): SearchResultDto[] => {
  const seen = new Set<string>();
  return results.filter((r) => {
    const year = r.releaseDate?.slice(0, 4);
    if (!year || r.source === 'archive') return true;
    const key = `${fold(r.title)}|${year}|${r.mediaType}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

/** Junta na ordem fixa das fontes (a grade não pula conforme a ordem de chegada). */
export const mergedResponse = (p: SearchProgress): SearchResponse => {
  const parts = SEARCH_SOURCES.map((s) => p.parts[s]).filter((x): x is SearchResponse => Boolean(x));
  return {
    results: dedupeResults(parts.flatMap((x) => x.results)),
    addonResults: parts.flatMap((x) => x.addonResults ?? []),
    tmdbEnabled: parts.length ? parts.some((x) => x.tmdbEnabled) : true,
    kids: parts.some((x) => x.kids === true),
  };
};

export const SOURCE_LABEL: Record<SearchSource, string> = {
  tmdb: 'TMDB',
  tvmaze: 'TVmaze',
  anilist: 'AniList',
  archive: 'Internet Archive',
  addons: 'addons',
};
