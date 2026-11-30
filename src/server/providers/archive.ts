import { withCache } from '../lib/cache.ts';
import { isPlayableVideo } from '../media/playable.ts';
import { isAdultTitle } from '../lib/adult-filter.ts';

const MINUTES = 60_000;

/**
 * Internet Archive: sem chave, gratuito. Restrito às coleções de `PUBLIC_DOMAIN_COLLECTIONS`
 * (a principal é `feature_films`), curadas pela própria Archive.org como domínio público / licença livre — é o
 * que garante que o player embutido e o torrent oficial abaixo são legais.
 * https://archive.org/details/feature_films
 */
const SEARCH_URL = 'https://archive.org/advancedsearch.php';
const METADATA_URL = 'https://archive.org/metadata';

/**
 * Coleções curadas pela própria Archive/agência como domínio público / licença livre, sem filtro por item.
 * Verificadas na API real (2026-11: todas devolvem `mediatype:movies`). Coleções abertas a upload
 * (ex.: `opensource_movies`, `community`) ficam de fora de propósito.
 */
const CURATED_COLLECTIONS = {
  feature_films: 'Longas clássicos',
  silent_films: 'Cinema mudo',
  prelinger: 'Prelinger (filmes de arquivo)',
  nasa: 'NASA',
  Film_Noir: 'Film noir',
  SciFi_Horror: 'Ficção científica e terror',
  universal_newsreels: 'Cinejornais Universal',
  usgovfilms: 'Filmes do governo dos EUA',
} as const;

/**
 * Coleções com envios de usuários ou fontes mistas: só entram itens cujo `licenseurl` declara domínio público/CC0.
 * É declaração de quem enviou (a Archive não audita), por isso o rótulo diz "marcada" e a tela mostra a fonte.
 */
const LICENSE_MARKED_COLLECTIONS = {
  moviesandfilms: 'Filmes (licença livre marcada)',
  animationandcartoons: 'Animação e desenhos (licença livre marcada)',
  classic_cartoons: 'Desenhos clássicos (licença livre marcada)',
  classic_tv: 'TV clássica (licença livre marcada)',
  short_films: 'Curtas (licença livre marcada)',
  vintage_cartoons: 'Desenhos antigos (licença livre marcada)',
  more_animation: 'Curtas de animação (licença livre marcada)',
  Comedy_Films: 'Comédia (licença livre marcada)',
  feature_films_picfixer: 'Picfixer: longas (licença livre marcada)',
  TheVideoCellarCollection: 'The Video Cellar (licença livre marcada)',
  computersandtechvideos: 'Computadores e tecnologia (licença livre marcada)',
  culturalandacademicfilms: 'Acadêmico e cultural (licença livre marcada)',
} as const;

export const ALL_PUBLIC_DOMAIN = 'all';

/**
 * Lista fechada exibida na tela. `all` busca a união de todas as coleções abaixo — é o acervo máximo sem
 * aumentar o risco: continua restrito ao que a Archive/agência publica ou ao que declara licença PD/CC0.
 */
export const PUBLIC_DOMAIN_COLLECTIONS = {
  [ALL_PUBLIC_DOMAIN]: 'Todo o acervo da Archive',
  ...CURATED_COLLECTIONS,
  ...LICENSE_MARKED_COLLECTIONS,
} as const;
export type PublicDomainCollection = keyof typeof PUBLIC_DOMAIN_COLLECTIONS;
const DEFAULT_COLLECTION: PublicDomainCollection = ALL_PUBLIC_DOMAIN;

const LICENSE_FILTERED = new Set<PublicDomainCollection>(Object.keys(LICENSE_MARKED_COLLECTIONS) as PublicDomainCollection[]);
export const PUBLIC_DOMAIN_LICENSE_CLAUSE =
  'licenseurl:("http://creativecommons.org/publicdomain/mark/1.0/" OR "http://creativecommons.org/licenses/publicdomain/" OR "http://creativecommons.org/publicdomain/zero/1.0/")';

export const isPublicDomainCollection = (value: string): value is PublicDomainCollection => Object.hasOwn(PUBLIC_DOMAIN_COLLECTIONS, value);

export interface ArchiveDoc {
  identifier: string;
  title: string;
  description?: string | string[];
  /** A API da Archive.org devolve como number quando é um ano único; normalizamos para string em `toMovie`. */
  year?: string | number;
}

export interface ArchiveMovie {
  identifier: string;
  title: string;
  overview: string;
  year: string | null;
  thumbnailUrl: string;
  embedUrl: string;
  torrentUrl: string;
  detailsUrl: string;
  /** Legenda que a própria Archive.org já hospeda para o item (transcrição automática ou enviada por alguém). Nem todo item tem. */
  subtitleUrl: string | null;
  /**
   * Se o item tem algum arquivo que o navegador toca (MP4/WebM). `undefined` quando ainda não
   * buscamos a lista de arquivos (a busca por relevância não a devolve) — nesse caso não dá pra
   * afirmar nada, então a interface não esconde o player P2P.
   */
  hasPlayableVideo?: boolean;
  /** Arquivo que o navegador toca direto (MP4/WebM), para o player do app. Nulo quando não há (aí cai no embed da Archive). */
  directVideoUrl?: string | null;
}

export interface ArchiveFile {
  name: string;
  format?: string;
  /** A API devolve o tamanho em bytes como texto. */
  size?: string;
}

/**
 * Melhor arquivo para tocar direto num <video>: prefere o derivado H.264 (leve e compatível), depois qualquer MP4/M4V,
 * depois WebM; em empate, o primeiro pelo nome (itens em partes, "1of3", "2of3"…, começam pela parte 1). Null quando o item só tem formatos que o navegador não toca.
 */
export const pickDirectVideoUrl = (identifier: string, files: ArchiveFile[] | undefined): string | null => {
  const rank = (f: ArchiveFile): number => {
    if ((f.format ?? '').toLowerCase().includes('h.264')) return 0;
    return /\.(mp4|m4v)$/i.test(f.name) ? 1 : 2;
  };
  const best = (files ?? [])
    .filter((f) => isPlayableVideo(f.name))
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, undefined, { numeric: true }))[0];
  return best ? `https://archive.org/download/${encodeURIComponent(identifier)}/${best.name.split('/').map(encodeURIComponent).join('/')}` : null;
};

const SUBTITLE_FORMATS = new Set(['subrip', 'webvtt']);

export const pickSubtitleUrl = (identifier: string, files: ArchiveFile[] | undefined): string | null => {
  const sub = files?.find((f) => SUBTITLE_FORMATS.has((f.format ?? '').toLowerCase()) || /\.(srt|vtt)$/i.test(f.name));
  return sub ? `https://archive.org/download/${encodeURIComponent(identifier)}/${sub.name.split('/').map(encodeURIComponent).join('/')}` : null;
};

const toOverview = (description: ArchiveDoc['description']): string => {
  if (!description) return '';
  const text = Array.isArray(description) ? description.join('\n') : description;
  return text.replace(/<[^>]+>/g, '').trim();
};

const toMovie = (doc: ArchiveDoc, subtitleUrl: string | null = null, hasPlayableVideo?: boolean, directVideoUrl: string | null = null): ArchiveMovie => {
  const id = encodeURIComponent(doc.identifier);
  return {
    identifier: doc.identifier,
    title: doc.title,
    overview: toOverview(doc.description),
    year: doc.year != null ? String(doc.year) : null,
    thumbnailUrl: `https://archive.org/services/img/${id}`,
    embedUrl: `https://archive.org/embed/${id}`,
    torrentUrl: `https://archive.org/download/${id}/${id}_archive.torrent`,
    detailsUrl: `https://archive.org/details/${id}`,
    subtitleUrl,
    hasPlayableVideo,
    directVideoUrl,
  };
};

/** Neutraliza sintaxe de busca do Lucene/Solr (parênteses, `:`, operadores booleanos) para o termo do
 *  usuário não conseguir escapar do escopo `collection:(feature_films) AND mediatype:(movies)` abaixo. */
const sanitizeSearchTerm = (raw: string): string =>
  raw
    .replace(/[+\-!(){}[\]^"~*?:\\/]/g, ' ')
    .replace(/\b(AND|OR|NOT)\b/g, (m) => m.toLowerCase())
    .replace(/\s+/g, ' ')
    .trim();

/** Escopo Solr de uma coleção. `all` une as curadas com as de licença marcada, cada grupo com sua regra. */
const collectionScope = (collection: PublicDomainCollection): string => {
  if (collection === ALL_PUBLIC_DOMAIN) {
    const curated = Object.keys(CURATED_COLLECTIONS).join(' OR ');
    const marked = Object.keys(LICENSE_MARKED_COLLECTIONS).join(' OR ');
    return `(collection:(${curated}) OR (collection:(${marked}) AND ${PUBLIC_DOMAIN_LICENSE_CLAUSE}))`;
  }
  const base = `collection:(${collection})`;
  return LICENSE_FILTERED.has(collection) ? `${base} AND ${PUBLIC_DOMAIN_LICENSE_CLAUSE}` : base;
};

export const archiveSearchPublicDomain = withCache(15 * MINUTES, async (query: string, limit = 24, collection: PublicDomainCollection = DEFAULT_COLLECTION): Promise<ArchiveMovie[]> => {
  const trimmed = sanitizeSearchTerm(query);
  const scoped = `${collectionScope(collection)} AND mediatype:(movies)`;
  const q = trimmed ? `${scoped} AND (${trimmed})` : scoped;
  const url = new URL(SEARCH_URL);
  url.searchParams.set('q', q);
  url.searchParams.set('output', 'json');
  url.searchParams.set('rows', String(limit));
  url.searchParams.set('sort[]', 'downloads desc');
  for (const field of ['identifier', 'title', 'description', 'year']) url.searchParams.append('fl[]', field);

  const res = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) {
    await res.body?.cancel();
    throw new Error(`Internet Archive respondeu ${res.status}`);
  }
  const data = (await res.json()) as { response?: { docs?: ArchiveDoc[] } };
  return (data.response?.docs ?? []).filter((d) => d.title && !isAdultTitle(d.title)).map((doc) => toMovie(doc));
});

export const archiveMovieDetails = withCache(24 * 60 * MINUTES, async (identifier: string): Promise<ArchiveMovie | null> => {
  const res = await fetch(`${METADATA_URL}/${encodeURIComponent(identifier)}`, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) {
    await res.body?.cancel();
    throw new Error(`Internet Archive respondeu ${res.status}`);
  }
  const data = (await res.json()) as { metadata?: ArchiveDoc; files?: ArchiveFile[] };
  if (!data.metadata) return null;
  const hasPlayableVideo = (data.files ?? []).some((file) => isPlayableVideo(file.name));
  return toMovie({ ...data.metadata, identifier }, pickSubtitleUrl(identifier, data.files), hasPlayableVideo, pickDirectVideoUrl(identifier, data.files));
});
