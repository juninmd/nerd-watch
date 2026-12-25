import type { Database } from 'bun:sqlite';
import { Hono } from 'hono';
import { archiveSearchPublicDomain } from '../providers/archive.ts';
import { anilistSearch } from '../providers/anilist.ts';
import { getDb } from '../db/database.ts';
import { isKidsProfile, kidsSafeTmdb, kidsSafeTvmaze } from '../profiles/kids.ts';
import { hasControlChar } from '../lib/text-guards.ts';
import { searchAddons } from '../providers/stremio/search.ts';
import { catalogKey, libraryStatusByKey } from '../repo/library-status.ts';
import { listEnabledAddons } from '../repo/stremio-addons.ts';
import { tmdbEnabled, tmdbImageUrl, tmdbSearchMulti } from '../providers/tmdb.ts';
import { tvmazeSearchShows } from '../providers/tvmaze.ts';
import type { SearchResult } from '../types.ts';
import { searchSuggestions } from './search-suggest.ts';

const MAX_QUERY_LEN = 200;

export const searchRoutes = new Hono();

/** Fontes da busca. `?source=` pede uma só: a tela mostra cada uma assim que ela responde (stream-goat). */
export const SEARCH_SOURCES = ['tmdb', 'archive', 'tvmaze', 'anilist', 'addons'] as const;
type SearchSource = (typeof SEARCH_SOURCES)[number];

const tmdbPart = async (query: string, kids = false): Promise<SearchResult[]> => {
  if (!tmdbEnabled()) return [];
  const rows = await tmdbSearchMulti(query);
  return rows.filter((r) => !kids || kidsSafeTmdb(r.genre_ids)).map((r) => ({
    source: 'tmdb',
    sourceId: String(r.id),
    mediaType: r.media_type as 'movie' | 'tv',
    title: r.title ?? r.name ?? '(sem título)',
    overview: r.overview,
    posterUrl: tmdbImageUrl(r.poster_path, 'w342'),
    releaseDate: r.release_date ?? r.first_air_date ?? null,
    voteAverage: r.vote_average,
  }));
};

const archivePart = async (query: string): Promise<SearchResult[]> =>
  (await archiveSearchPublicDomain(query, 12)).map((m) => ({
    source: 'archive',
    sourceId: m.identifier,
    mediaType: 'movie',
    title: m.title,
    overview: m.overview,
    posterUrl: m.thumbnailUrl,
    releaseDate: m.year ? `${m.year}-01-01` : null,
    voteAverage: null,
  }));

const tvmazePart = async (query: string, kids = false): Promise<SearchResult[]> =>
  (await tvmazeSearchShows(query)).filter((s) => !kids || kidsSafeTvmaze(s.genres)).map((s) => ({
    source: 'tvmaze',
    sourceId: String(s.id),
    mediaType: 'tv',
    title: s.name,
    overview: s.overview ?? '',
    posterUrl: s.imageUrl,
    releaseDate: s.year ? `${s.year}-01-01` : null,
    voteAverage: s.rating,
  }));

const anilistPart = async (query: string): Promise<SearchResult[]> =>
  (await anilistSearch(query, 12)).map((m) => ({
    source: 'anilist',
    sourceId: String(m.id),
    mediaType: m.format === 'MOVIE' ? 'movie' : 'tv',
    title: m.title,
    overview: m.overview ?? '',
    posterUrl: m.imageUrl,
    releaseDate: m.year ? `${m.year}-01-01` : null,
    voteAverage: m.averageScore === null ? null : m.averageScore / 10,
  }));

const addonsPart = (query: string) =>
  getDb().then((db) => searchAddons(listEnabledAddons(db), query));

const TITLE_PARTS: Record<Exclude<SearchSource, 'addons'>, (q: string, kids?: boolean) => Promise<SearchResult[]>> = {
  tmdb: tmdbPart,
  archive: archivePart,
  tvmaze: tvmazePart,
  anilist: anilistPart,
};

/**
 * Marca o que já está na biblioteca: o cartão mostra "Assistido"/"Quero ver" e o botão vira "já está na lista", em
 * vez de oferecer "adicionar" para o que a pessoa já tem. Consulta local, só com os ids desta resposta.
 */
const withLibraryStatus = (db: Database, results: SearchResult[]): SearchResult[] => {
  if (results.length === 0) return results;
  const status = libraryStatusByKey(db, results);
  return results.map((r) => {
    const s = status.get(catalogKey(r));
    return s ? { ...r, libraryStatus: s } : r;
  });
};

const readQuery = (raw: string | undefined): string | { error: string } => {
  const query = raw?.trim() ?? '';
  if (!query) return { error: 'parâmetro "q" é obrigatório' };
  if (query.length > MAX_QUERY_LEN || hasControlChar(query)) return { error: 'consulta inválida' };
  return query;
};

/** Fontes que o perfil infantil usa: só as que dizem o gênero de cada título. */
const KIDS_SOURCES: ReadonlySet<SearchSource> = new Set(['tmdb', 'tvmaze']);

/** Até 8 nomes para o campo de busca enquanto se digita (TMDB com chave; sem ela, TVmaze). */
searchRoutes.get('/suggest', async (c) => {
  const query = readQuery(c.req.query('q'));
  if (typeof query !== 'string') return c.json(query, 400);
  // As sugestões não trazem gênero: no perfil infantil elas mostrariam nomes de qualquer título.
  if (isKidsProfile(await getDb())) return c.json({ suggestions: [], kids: true });
  // Sugestão é ajuda, não resultado: fonte fora do ar vira lista vazia (e a próxima tecla tenta de novo).
  return c.json({ suggestions: await searchSuggestions(query).catch(() => []) });
});

searchRoutes.get('/', async (c) => {
  const query = readQuery(c.req.query('q'));
  if (typeof query !== 'string') return c.json(query, 400);
  const source = c.req.query('source');
  if (source !== undefined && !(SEARCH_SOURCES as readonly string[]).includes(source))
    return c.json({ error: `source deve ser um de: ${SEARCH_SOURCES.join(', ')}` }, 400);
  const db = await getDb();
  const kids = isKidsProfile(db);
  if (source !== undefined) {
    const selected = source as SearchSource;
    if (kids && !KIDS_SOURCES.has(selected)) return c.json({ results: [], addonResults: [], tmdbEnabled: tmdbEnabled(), kids });
    try {
      const [results, addonResults] = selected === 'addons'
        ? [[], await addonsPart(query)]
        : [withLibraryStatus(db, await TITLE_PARTS[selected](query, kids)), []];
      return c.json({ results, addonResults, tmdbEnabled: tmdbEnabled(), kids });
    } catch {
      return c.json({ error: 'fonte de busca indisponível' }, 502);
    }
  }

  // A busca agregada mantém os resultados das fontes que responderam.
  const parts = Object.entries(TITLE_PARTS).filter(([name]) => !kids || KIDS_SOURCES.has(name as SearchSource));
  const [titleParts, addonResults] = await Promise.all([
    Promise.all(parts.map(([, part]) => part(query, kids).catch(() => []))),
    kids ? Promise.resolve([]) : addonsPart(query).catch(() => []),
  ]);
  return c.json({ results: withLibraryStatus(db, titleParts.flat()), addonResults, tmdbEnabled: tmdbEnabled(), kids });
});
