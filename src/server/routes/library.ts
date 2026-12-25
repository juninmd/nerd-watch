import { Hono } from 'hono';
import { getDb } from '../db/database.ts';
import { guardInput, parsePage, readJsonObject } from '../http/json-body.ts';
import { enrichTvmazeStats } from '../metadata/tvmaze-stats.ts';
import { refreshAllChannelLinks } from '../repo/telegram-links.ts';
import { type BulkLibraryAction, bulkLibraryAction, listLibrary, listLibraryPage, removeLibraryEntry, rewatchLibraryEntry, upsertLibraryEntry, type LibraryItem } from '../repo/library.ts';
import { listDiary, listLibraryHistory, parseHistoryPage } from '../repo/library-history.ts';
import { InvalidProgressError, markProgressThrough, ProgressNotFoundError } from '../repo/library-progress.ts';
import { getTitle } from '../repo/titles.ts';
import { searchTitleIds, TITLE_SEARCH_LIMIT_MAX } from '../repo/title-search.ts';
import { listUpNext } from '../repo/up-next.ts';
import { parseCatalogTitle, TITLE_INPUT_ERROR, upsertCatalogTitle } from './library-title-input.ts';
import { httpsUrlOrNull } from '../lib/catalog-text.ts';
import { tmdbImageUrl } from '../providers/tmdb.ts';
import { normalizeTags, parseStoredTags, TAGS_PER_TITLE_MAX } from '../../shared/tags.ts';
import { type TitleSource, WATCH_STATUSES, type WatchStatus } from '../types.ts';

export const libraryRoutes = new Hono();

const isNonEmptyString = (v: unknown): v is string => typeof v === 'string' && v.length > 0;

const isWatchStatus = (v: unknown): v is WatchStatus => typeof v === 'string' && WATCH_STATUSES.includes(v as WatchStatus);

/** Fontes que guardam a URL completa do pôster; as demais guardam só o caminho da TMDB. */
const ABSOLUTE_POSTER_SOURCES: ReadonlySet<TitleSource> = new Set(['archive', 'tvmaze', 'anilist', 'manual']);

export const posterUrl = (source: TitleSource, posterPath: string | null): string | null =>
  ABSOLUTE_POSTER_SOURCES.has(source) ? posterPath : tmdbImageUrl(posterPath, 'w342');

const posterUrlFor = (item: LibraryItem): string | null => posterUrl(item.title.source, item.title.poster_path);

/** Fundo do destaque do início. URL completa só passa se for https: a entrada não valida o backdrop dessas fontes. */
export const backdropUrl = (source: TitleSource, backdropPath: string | null): string | null =>
  ABSOLUTE_POSTER_SOURCES.has(source) ? httpsUrlOrNull(backdropPath) : tmdbImageUrl(backdropPath, 'w780');

export const libraryItemResponse = (item: LibraryItem) => ({
  id: item.id,
  titleId: item.title_id,
  watchStatus: item.watch_status,
  rating: item.rating,
  notes: item.notes,
  currentSeason: item.current_season,
  currentEpisode: item.current_episode,
  rewatchCount: item.rewatch_count,
  tags: parseStoredTags(item.tags),
  addedAt: item.added_at,
  updatedAt: item.updated_at,
  title: {
    id: item.title.id,
    sourceId: item.title.source_id,
    source: item.title.source,
    mediaType: item.title.media_type,
    title: item.title.title,
    // Só o destaque do Início lê a sinopse, e ele só mostra o que está em andamento: mandar todas aumentava a lista em metade.
    ...(item.watch_status === 'watching' && { overview: item.title.overview }),
    posterUrl: posterUrlFor(item),
    backdropUrl: backdropUrl(item.title.source, item.title.backdrop_path),
    releaseDate: item.title.release_date,
    voteAverage: item.title.vote_average,
  },
});

export const LIBRARY_PAGE_MAX = 200;
const LIBRARY_PAGE_DEFAULT = 60;

/**
 * Sem `limit` nem `offset` devolve tudo, como antes: a tela da Biblioteca filtra, ordena e conta no navegador.
 * Com um deles pagina (`limit` 1..200, padrão 60). `total` vem sempre e respeita `status`.
 */
libraryRoutes.get('/', (c) =>
  guardInput(c, async () => {
    const statusParam = c.req.query('status');
    if (statusParam && !isWatchStatus(statusParam)) return c.json({ error: 'status inválido' }, 400);
    const status = statusParam as WatchStatus | undefined;
    const limitRaw = c.req.query('limit');
    const offsetRaw = c.req.query('offset');
    const db = await getDb();
    if (limitRaw === undefined && offsetRaw === undefined) {
      const items = listLibrary(db, status);
      return c.json({ items: items.map(libraryItemResponse), total: items.length });
    }
    const { limit, offset } = parsePage(limitRaw, offsetRaw, LIBRARY_PAGE_MAX, LIBRARY_PAGE_DEFAULT);
    const page = listLibraryPage(db, { status, limit, offset });
    return c.json({ items: page.items.map(libraryItemResponse), total: page.total, limit, offset });
  }),
);

const SEARCH_QUERY_MAX = 200;

/**
 * Busca no catálogo local (FTS5): nome, nome original, gênero, sinopse e ano, sem acento.
 * Devolve só ids, do mais relevante para o menos; a tela cruza com a biblioteca que já carregou.
 */
libraryRoutes.get('/search', async (c) => {
  const q = c.req.query('q')?.trim() ?? '';
  if (!q || q.length > SEARCH_QUERY_MAX) return c.json({ error: `q deve ter de 1 a ${SEARCH_QUERY_MAX} caracteres` }, 400);
  const raw = c.req.query('limit');
  const limit = raw === undefined ? 200 : Number(raw);
  if (!Number.isInteger(limit) || limit < 1 || limit > TITLE_SEARCH_LIMIT_MAX) return c.json({ error: `limit deve ser inteiro entre 1 e ${TITLE_SEARCH_LIMIT_MAX}` }, 400);
  return c.json({ titleIds: searchTitleIds(await getDb(), q, limit) });
});

const UP_NEXT_LIMIT_MAX = 50;

/** Séries em andamento com o próximo episódio não visto; ordenadas pela atividade da biblioteca. */
libraryRoutes.get('/up-next', async (c) => {
  const raw = c.req.query('limit');
  const limit = raw === undefined ? 12 : Number(raw);
  if (!Number.isInteger(limit) || limit < 1 || limit > UP_NEXT_LIMIT_MAX) return c.json({ error: `limit deve ser inteiro entre 1 e ${UP_NEXT_LIMIT_MAX}` }, 400);
  const rows = listUpNext(await getDb(), limit);
  return c.json({
    items: rows.map((r) => ({
      titleId: r.titleId,
      title: { sourceId: r.sourceId, source: r.source, mediaType: r.mediaType, title: r.title, posterUrl: posterUrl(r.source, r.posterPath) },
      seasonNumber: r.seasonNumber,
      episodeNumber: r.episodeNumber,
      episodeName: r.episodeName,
      runtime: r.runtime,
      activityAt: r.activityAt,
      channelVideo: r.channelVideo,
      newEpisodes: r.newEpisodes,
    })),
  });
});

const isSeasonNumber = (v: unknown): v is number => Number.isInteger(v) && typeof v === 'number' && (v as number) >= 0 && (v as number) <= 999;
const isEpisodeNumber = (v: unknown): v is number => Number.isInteger(v) && typeof v === 'number' && (v as number) >= 1 && (v as number) <= 9999;

/**
 * Marca "onde parei" num episódio e todos os anteriores ficam vistos (um único marcador por série).
 * `changed: false` = nada gravado (já estava ali); o cliente só guarda o desfazer quando `changed` é true.
 */
libraryRoutes.post('/:titleId/progress', (c) =>
  guardInput(c, async () => {
    const body = await readJsonObject(c);
    if (!isSeasonNumber(body.seasonNumber) || !isEpisodeNumber(body.episodeNumber)) {
      return c.json({ error: 'seasonNumber (inteiro 0-999) e episodeNumber (inteiro 1-9999) são obrigatórios' }, 400);
    }
    try {
      const result = markProgressThrough(await getDb(), c.req.param('titleId'), body.seasonNumber, body.episodeNumber);
      return c.json({
        changed: result.changed,
        previous: result.previous,
        item: libraryItemResponse(result.item),
      });
    } catch (err) {
      if (err instanceof ProgressNotFoundError) return c.json({ error: err.message }, 404);
      if (err instanceof InvalidProgressError) return c.json({ error: err.message }, 400);
      throw err;
    }
  }),
);

libraryRoutes.post('/', (c) =>
  guardInput(c, async () => {
    const body = await readJsonObject(c, 32 * 1024);
    const input = parseCatalogTitle(body);
    if (!input) return c.json({ error: TITLE_INPUT_ERROR }, 400);
    if (body.watchStatus !== undefined && !isWatchStatus(body.watchStatus)) return c.json({ error: 'watchStatus inválido' }, 400);

    const db = await getDb();
    const titleRow = upsertCatalogTitle(db, input);
    const item = upsertLibraryEntry(db, titleRow.id, { watchStatus: isWatchStatus(body.watchStatus) ? body.watchStatus : 'want' }, { recordSession: true });
    refreshAllChannelLinks(db);
    // Em segundo plano: a resposta não espera a TVmaze.
    void enrichTvmazeStats(db, titleRow);
    return c.json(libraryItemResponse(item), 201);
  }),
);

interface PatchLibraryBody {
  watchStatus?: WatchStatus;
  rating?: number | null;
  notes?: string | null;
  currentSeason?: number | null;
  currentEpisode?: number | null;
  tags?: unknown;
}

const MAX_NOTES_LEN = 5000;

libraryRoutes.patch('/:titleId', (c) =>
  guardInput(c, async () => {
    const titleId = c.req.param('titleId');
    const body = (await readJsonObject(c)) as PatchLibraryBody;
    if (body.watchStatus !== undefined && !isWatchStatus(body.watchStatus)) return c.json({ error: 'watchStatus inválido' }, 400);
    if (body.rating !== undefined && body.rating !== null && (typeof body.rating !== 'number' || !Number.isInteger(body.rating) || body.rating < 0 || body.rating > 10)) {
      return c.json({ error: 'rating deve ser um inteiro de 0 a 10' }, 400);
    }
    if (body.notes !== undefined && body.notes !== null && (typeof body.notes !== 'string' || body.notes.length > MAX_NOTES_LEN)) {
      return c.json({ error: `notes deve ser texto com no máximo ${MAX_NOTES_LEN} caracteres` }, 400);
    }
    if (body.currentSeason !== undefined && body.currentSeason !== null && !isSeasonNumber(body.currentSeason)) {
      return c.json({ error: 'currentSeason deve ser inteiro de 0 a 999' }, 400);
    }
    if (body.currentEpisode !== undefined && body.currentEpisode !== null && !isEpisodeNumber(body.currentEpisode)) {
      return c.json({ error: 'currentEpisode deve ser inteiro de 1 a 9999' }, 400);
    }

    if (body.tags !== undefined && (!Array.isArray(body.tags) || body.tags.length > TAGS_PER_TITLE_MAX * 2)) {
      return c.json({ error: `tags deve ser uma lista com até ${TAGS_PER_TITLE_MAX} textos` }, 400);
    }
    const { tags, ...rest } = body;
    const db = await getDb();
    if (!getTitle(db, titleId)) return c.json({ error: 'título não encontrado' }, 404);
    const item = upsertLibraryEntry(db, titleId, { ...rest, tags: tags === undefined ? undefined : normalizeTags(tags as unknown[]) });
    return c.json(libraryItemResponse(item));
  }),
);

libraryRoutes.delete('/:entryId', async (c) => {
  const db = await getDb();
  removeLibraryEntry(db, c.req.param('entryId'));
  refreshAllChannelLinks(db);
  return c.body(null, 204);
});

/** Diário de visualizações. Registrada antes de `/:titleId/...` para "diary" não ser lido como id. */
libraryRoutes.get('/diary/entries', async (c) => {
  const page = parseHistoryPage(c.req.query('limit'), c.req.query('offset'));
  if (!page) return c.json({ error: 'limit deve ser de 1 a 100 e offset um inteiro não negativo' }, 400);
  const { items, total } = listDiary(await getDb(), page);
  return c.json({
    items: items.map((r) => ({
      id: r.id,
      at: r.at,
      rating: r.rating,
      title: { id: r.titleId, title: r.title, source: r.source, sourceId: r.sourceId, mediaType: r.mediaType, posterUrl: posterUrl(r.source as TitleSource, r.posterPath) },
    })),
    total,
    limit: page.limit,
    offset: page.offset,
  });
});

libraryRoutes.get('/:titleId/history', async (c) => {
  const page = parseHistoryPage(c.req.query('limit'), c.req.query('offset'));
  if (!page) return c.json({ error: 'limit deve ser de 1 a 100 e offset um inteiro não negativo' }, 400);
  const listing = listLibraryHistory(await getDb(), c.req.param('titleId'), page);
  return c.json({
    items: listing.items.map((r) => ({ id: r.id, kind: r.kind, at: r.at, detail: r.detail })),
    total: listing.total,
    limit: listing.limit,
    offset: listing.offset,
  });
});

libraryRoutes.post('/:titleId/rewatch', async (c) => {
  const outcome = rewatchLibraryEntry(await getDb(), c.req.param('titleId'));
  if (outcome.ok) return c.json(libraryItemResponse(outcome.item));
  if (outcome.reason === 'not_found') return c.json({ error: 'título não está na lista' }, 404);
  return c.json({ error: 'só dá para rever um título marcado como assistido' }, 409);
});

const BULK_LIMIT = 500;

libraryRoutes.post('/bulk', (c) =>
  guardInput(c, async () => {
    const body = await readJsonObject(c, 64 * 1024);
    if (!Array.isArray(body.titleIds) || !body.titleIds.every(isNonEmptyString)) return c.json({ error: 'titleIds deve ser uma lista de ids' }, 400);
    if (body.titleIds.length > BULK_LIMIT) return c.json({ error: `no máximo ${BULK_LIMIT} itens por vez` }, 400);

    let action: BulkLibraryAction;
    if (body.action === 'remove') action = { type: 'remove' };
    else if (body.action === 'status' && isWatchStatus(body.watchStatus)) action = { type: 'status', watchStatus: body.watchStatus };
    else return c.json({ error: 'action deve ser "remove" ou "status" (com watchStatus válido)' }, 400);

    const db = await getDb();
    const affected = bulkLibraryAction(db, body.titleIds, action);
    refreshAllChannelLinks(db);
    return c.json({ affected });
  }),
);
