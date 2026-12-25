import { Hono } from 'hono';
import { getDb } from '../db/database.ts';
import { assertKnownKeys, guardInput, readJsonObject } from '../http/json-body.ts';
import { hasControlChar } from '../lib/text-guards.ts';
import { ValidationError } from '../lib/validation-error.ts';
import { boardsOf } from '../providers/stremio/boards.ts';
import { invalidateAddonCache } from '../providers/stremio/cache.ts';
import { AddonError } from '../providers/stremio/client.ts';
import { communityAddons } from '../providers/stremio/community.ts';
import { type AddonStream, fetchCatalog, fetchManifestFrom, fetchMeta, fetchStreams } from '../providers/stremio/protocol.ts';
import { addonStatus, invalidateAddonStatus } from '../providers/stremio/status.ts';
import { streamsForTitle } from '../providers/stremio/title-streams.ts';
import { parseAddonUrl } from '../providers/stremio/url.ts';
import { deleteAddon, getAddon, type InstalledAddon, listAddons, listEnabledAddons, saveAddon, setAddonEnabled } from '../repo/stremio-addons.ts';
import { subtitleFailureText } from './subtitles-vtt.ts';
import { loadSubtitleAsVtt } from '../subtitles/load.ts';
import { addonMagnet, type AddonTorrentRef } from '../torrent/addon-torrent.ts';
import type { EpisodeHint } from '../torrent/episode-file.ts';
import {
  TorrentBadFileIndexError,
  TorrentDisabledError,
  TorrentNoPlayableVideoError,
  TorrentUnavailableError,
  openP2pVideo,
} from '../torrent/engine.ts';
import { torrentConversionAvailable } from '../torrent/live.ts';
import { MagnetError } from '../torrent/magnet.ts';

export const stremioRoutes = new Hono();

const IMDB_ID_RE = /^tt\d{5,10}$/;
/** Id de episódio do protocolo (`tt123:2:5`) → temporada e episódio, para achar o arquivo no pack. */
const SERIES_EPISODE_RE = /:(\d{1,4}):(\d{1,4})$/;
const episodeHintOf = (itemId: string): EpisodeHint | null => {
  const m = SERIES_EPISODE_RE.exec(itemId);
  return m ? { season: Number(m[1]), episode: Number(m[2]) } : null;
};

/** O manifest URL pode ter token no caminho: o cliente só recebe o domínio. */
const toDto = (a: InstalledAddon) => ({
  id: a.id,
  host: new URL(a.baseUrl).host,
  name: a.manifest.name,
  version: a.manifest.version,
  description: a.manifest.description,
  logo: a.manifest.logo,
  background: a.manifest.background,
  types: a.manifest.types,
  resources: a.manifest.resources,
  catalogs: a.manifest.catalogs,
  idPrefixes: a.manifest.idPrefixes,
  configurable: a.manifest.configurable,
  configurationRequired: a.manifest.configurationRequired,
  enabled: a.enabled,
  addedAt: a.addedAt,
});

/** Falha do addon vira 502/504 com mensagem fixa; qualquer outro erro segue para o handler padrão. */
const guardAddon = (c: Parameters<typeof guardInput>[0], run: () => Response | Promise<Response>): Promise<Response> =>
  guardInput(c, async () => {
    try {
      return await run();
    } catch (err) {
      if (err instanceof AddonError) {
        const status = err.failure === 'timeout' ? 504 : err.failure === 'untrusted_url' ? 400 : 502;
        return c.json({ error: err.message }, status);
      }
      throw err;
    }
  });

/** Vitrine da lista oficial do Stremio, sem torrent/debrid; instalar continua sendo o POST de sempre. */
stremioRoutes.get('/community', async (c) => {
  try {
    return c.json({ addons: await communityAddons() });
  } catch {
    return c.json({ error: 'lista de addons da comunidade indisponível' }, 502);
  }
});

stremioRoutes.get('/addons', async (c) => c.json({ addons: listAddons(await getDb()).map(toDto) }));

stremioRoutes.post('/addons', (c) =>
  guardAddon(c, async () => {
    const body = await readJsonObject(c);
    assertKnownKeys(body, ['url']);
    const parsed = parseAddonUrl(body.url);
    const manifest = await fetchManifestFrom(parsed.manifestUrl);
    const addon = saveAddon(await getDb(), { manifestUrl: parsed.manifestUrl, baseUrl: parsed.baseUrl, manifest });
    invalidateAddonCache(parsed.baseUrl);
    return c.json(toDto(addon), 201);
  }),
);

/**
 * Saúde do addon: rebusca o manifest por id, com cache curto e dedupe (ver `providers/stremio/status.ts`).
 * A tela de addons pede isso para cada addon ao abrir; sem o cache era uma requisição por visita.
 */
stremioRoutes.get('/addons/:id/status', (c) =>
  withAddon(c, async (addon) =>
    c.json(
      await addonStatus(addon, {
        // O manifest já está sendo buscado: se o addon publicou catálogos/versão novos, guarda (sem isso só reinstalando).
        check: async (manifestUrl) => {
          const fresh = await fetchManifestFrom(manifestUrl);
          if (JSON.stringify(fresh) !== JSON.stringify(addon.manifest)) {
            saveAddon(await getDb(), { manifestUrl, baseUrl: addon.baseUrl, manifest: fresh });
          }
          return fresh;
        },
      }),
    ),
  ),
);

/** Streams de todos os addons para um título do TMDB (ex.: Brazuca, que não tem catálogo). */
stremioRoutes.get('/streams', (c) =>
  guardInput(c, async () => {
    const mediaType = c.req.query('mediaType');
    const imdbRaw = c.req.query('imdbId');
    if (imdbRaw !== undefined && !IMDB_ID_RE.test(imdbRaw)) throw new ValidationError('imdbId inválido');
    const tmdbId = Number(c.req.query('tmdbId'));
    const hasTmdb = Number.isInteger(tmdbId) && tmdbId > 0;

    // Item aberto no catálogo de um addon: o stream dele vem pelo id original, mesmo sem IMDb.
    const ownAddonId = c.req.query('addonId');
    const ownType = c.req.query('type');
    const ownItemId = c.req.query('itemId');
    const ownParts = [ownAddonId, ownType, ownItemId].filter((v) => v !== undefined).length;
    if (ownParts !== 0 && ownParts !== 3) throw new ValidationError('addonId, type e itemId vão juntos');
    if (ownAddonId !== undefined && !/^[A-Za-z0-9_-]{1,100}$/.test(ownAddonId)) throw new ValidationError('addonId inválido');
    if (ownType !== undefined && !/^[a-z0-9_-]{1,40}$/.test(ownType)) throw new ValidationError('type inválido');
    if (ownItemId !== undefined && (!/^[^/\\?#]{1,300}$/.test(ownItemId) || hasControlChar(ownItemId))) throw new ValidationError('itemId inválido');
    const own = ownAddonId !== undefined && ownType !== undefined && ownItemId !== undefined ? { addonId: ownAddonId, type: ownType, itemId: ownItemId } : undefined;

    if ((!hasTmdb && imdbRaw === undefined && !own) || (mediaType !== 'movie' && mediaType !== 'tv')) throw new ValidationError('informe tmdbId ou imdbId e mediaType (movie|tv)');
    const num = (k: string): number | null => {
      const v = c.req.query(k);
      return v && /^\d{1,4}$/.test(v) ? Number(v) : null;
    };
    // Nome/ano do título: só servem para achar o item no catálogo de addon que usa id próprio.
    const title = c.req.query('title')?.trim() ?? '';
    if (title.length > 200 || hasControlChar(title)) throw new ValidationError('title inválido');
    const year = c.req.query('year')?.trim() ?? '';
    if (year !== '' && !/^\d{4}$/.test(year)) throw new ValidationError('year inválido');
    // `only`: um addon por vez, para a tela de carregamento mostrar cada um assim que ele responde.
    const only = c.req.query('only');
    if (only !== undefined && !/^[A-Za-z0-9_-]{1,100}$/.test(only)) throw new ValidationError('only inválido');
    const addons = listEnabledAddons(await getDb()).filter((a) => only === undefined || a.id === only);
    return c.json(
      await streamsForTitle(addons, {
        mediaType,
        tmdbId: hasTmdb ? tmdbId : undefined,
        imdbId: imdbRaw,
        season: num('season'),
        episode: num('episode'),
        title: title || undefined,
        year: year || null,
        own,
      }),
    );
  }),
);

/** Liga/desliga o addon sem remover: desligado continua instalado, mas fora das consultas automáticas. */
stremioRoutes.patch('/addons/:id', (c) =>
  guardInput(c, async () => {
    const body = await readJsonObject(c);
    assertKnownKeys(body, ['enabled']);
    if (typeof body.enabled !== 'boolean') return c.json({ error: 'enabled (true|false) é obrigatório' }, 400);
    const db = await getDb();
    const id = c.req.param('id');
    if (!setAddonEnabled(db, id, body.enabled)) return c.json({ error: 'addon não encontrado' }, 404);
    const addon = getAddon(db, id);
    return addon ? c.json(toDto(addon)) : c.json({ error: 'addon não encontrado' }, 404);
  }),
);

stremioRoutes.delete('/addons/:id', async (c) => {
  const id = c.req.param('id');
  const db = await getDb();
  const existing = getAddon(db, id);
  const removed = deleteAddon(db, id);
  if (removed) {
    invalidateAddonStatus(id);
    if (existing) invalidateAddonCache(existing.baseUrl);
  }
  return removed ? c.json({ ok: true }) : c.json({ error: 'addon não encontrado' }, 404);
});

const withAddon = (c: Parameters<typeof guardInput>[0], run: (a: InstalledAddon) => Promise<Response>): Promise<Response> =>
  guardAddon(c, async () => {
    const addon = getAddon(await getDb(), c.req.param('id') ?? '');
    if (!addon) return c.json({ error: 'addon não encontrado' }, 404);
    return run(addon);
  });

stremioRoutes.get('/addons/:id/catalog/:type/:catalogId', (c) =>
  withAddon(c, async (addon) => {
    const type = c.req.param('type');
    const catalogId = c.req.param('catalogId');
    const catalog = addon.manifest.catalogs.find((k) => k.type === type && k.id === catalogId);
    if (!catalog) throw new ValidationError('catálogo não declarado pelo addon');

    const search = c.req.query('search')?.trim().slice(0, 100) || undefined;
    const skipRaw = c.req.query('skip');
    const skip = skipRaw === undefined ? 0 : /^\d{1,6}$/.test(skipRaw) ? Number(skipRaw) : Number.NaN;
    if (!Number.isFinite(skip)) throw new ValidationError('skip inválido');

    // Gênero e ano só passam se o próprio manifest anunciar o filtro: adivinhar nome de gênero em
    // addon que não filtra devolve catálogo vazio (ou o catálogo inteiro) sem o usuário entender.
    const genreQuery = c.req.query('genre')?.trim() || undefined;
    // Gênero obrigatório no manifest: sem escolha, o primeiro, como o app do Stremio faz.
    const genre = genreQuery ?? (catalog.genreRequired ? catalog.genres[0] : undefined);
    if (genre !== undefined && (genre.length > 80 || hasControlChar(genre))) throw new ValidationError('genre inválido');
    if (genre && catalog.genres.length > 0 && !catalog.genres.includes(genre)) throw new ValidationError('gênero não declarado por este catálogo');

    const year = c.req.query('year')?.trim() || undefined;
    if (year !== undefined && !/^\d{4}$/.test(year)) throw new ValidationError('year inválido');
    if (year && !catalog.yearFilter) throw new ValidationError('este catálogo não filtra por ano');

    // Catálogo só de busca, sem termo: o addon responderia erro ou lixo; lista vazia é a resposta certa.
    if (catalog.searchRequired && !search) return c.json({ items: [] });
    return c.json({ items: await fetchCatalog(addon.baseUrl, type, catalogId, { search, skip, genre, year }) });
  }),
);

/** Quadros (catálogos) de todos os addons instalados, para a tela Descobrir. Sem rede: sai do manifest guardado. */
stremioRoutes.get('/boards', async (c) => c.json({ boards: boardsOf(listEnabledAddons(await getDb())) }));

stremioRoutes.get('/addons/:id/meta/:type/:itemId', (c) =>
  withAddon(c, async (addon) => {
    const meta = await fetchMeta(addon.baseUrl, c.req.param('type'), c.req.param('itemId'));
    return meta ? c.json(meta) : c.json({ error: 'item não encontrado no addon' }, 404);
  }),
);

stremioRoutes.get('/addons/:id/streams/:type/:itemId', (c) =>
  withAddon(c, async (addon) => {
    const streams = await fetchStreams(addon.baseUrl, c.req.param('type'), c.req.param('itemId'));
    // `trackers` fica no servidor: o cliente não precisa dele para tocar, e o addon não dita o que vai ao navegador.
    return c.json({
      streams: streams.map((s) => ({
        kind: s.kind,
        title: s.title,
        name: s.name,
        description: s.description,
        url: s.url,
        infoHash: s.infoHash,
        fileIdx: s.fileIdx,
        filename: s.filename,
        videoSize: s.videoSize,
        notWebReady: s.notWebReady,
        bingeGroup: s.bingeGroup,
        countryWhitelist: s.countryWhitelist,
        subtitleLangs: s.subtitleLangs,
        subtitles: s.subtitles.map(({ id, lang }) => ({ id, lang })),
        trackerCount: s.trackerCount,
      })),
    });
  }),
);

/**
 * Legenda que o addon publica para um stream (`stream.subtitles`). O cliente manda a posição na lista,
 * nunca a URL: o servidor reconsulta o addon, baixa a faixa com a mesma barreira das outras legendas
 * (host público, teto de 2 MB, redirect checado) e devolve WebVTT.
 */
stremioRoutes.get('/addons/:id/subtitles/:type/:itemId/:streamIndex/:subIndex', (c) =>
  withAddon(c, async (addon) => {
    const streamIndex = c.req.param('streamIndex');
    const subIndex = c.req.param('subIndex').replace(/\.vtt$/i, '');
    if (!/^\d{1,3}$/.test(streamIndex) || !/^\d{1,3}$/.test(subIndex)) throw new ValidationError('legenda inválida');

    const streams = await fetchStreams(addon.baseUrl, c.req.param('type'), c.req.param('itemId'));
    const track = streams[Number(streamIndex)]?.subtitles[Number(subIndex)];
    if (!track) throw new ValidationError('esta legenda não está mais na lista do addon; recarregue a página');

    const loaded = await loadSubtitleAsVtt(track.url);
    if (!loaded.ok) return c.json({ error: subtitleFailureText(loaded.reason) }, 502);
    return c.body(loaded.vtt, 200, {
      'Content-Type': 'text/vtt; charset=utf-8',
      // A faixa é do addon; um cache curto evita rebaixar o mesmo arquivo a cada seek.
      'Cache-Control': 'private, max-age=3600',
    });
  }),
);

/**
 * Abre o torrent de um stream do addon no engine local e devolve o mesmo contrato de `/api/torrent/open`,
 * então a interface reusa o painel P2P. O `index` é a posição na lista e o addon é reconsultado aqui:
 * um infohash/tracker não vem do cliente, só do que o addon acabou de responder.
 */
stremioRoutes.post('/addons/:id/streams/:type/:itemId/:index/open', (c) =>
  withAddon(c, async (addon) => {
    const index = c.req.param('index');
    if (!/^\d{1,3}$/.test(index)) throw new ValidationError('stream inválido');
    const fileIndexRaw = c.req.query('fileIndex');
    const fileIndex = fileIndexRaw === undefined ? undefined : /^\d{1,6}$/.test(fileIndexRaw) ? Number(fileIndexRaw) : Number.NaN;
    if (fileIndex !== undefined && !Number.isFinite(fileIndex)) throw new ValidationError('fileIndex inválido');

    const streams = await fetchStreams(addon.baseUrl, c.req.param('type'), c.req.param('itemId'));
    const stream: AddonStream | undefined = streams[Number(index)];
    if (!stream) throw new ValidationError('stream não está mais na lista do addon; recarregue a página');
    if (stream.kind !== 'torrent' || !stream.infoHash) throw new ValidationError('este stream não é um torrent');

    const ref: AddonTorrentRef = { infoHash: stream.infoHash, name: stream.filename ?? stream.title, trackers: stream.trackers };
    // Série: o id do protocolo carrega temporada/episódio, e o engine usa isso para achar o arquivo
    // certo quando o pack não vem com `fileIdx`.
    const episode = episodeHintOf(c.req.param('itemId'));
    const open = (index?: number) => openP2pVideo(ref.infoHash, addonMagnet(ref), index, episode ?? undefined, torrentConversionAvailable());
    let failure: unknown;
    try {
      // Sem escolha do usuário, o `fileIdx` do addon aponta o episódio certo do pack; trocar arquivo no painel manda `fileIndex`.
      return c.json(await open(fileIndex ?? stream.fileIdx ?? undefined));
    } catch (err) {
      failure = err;
    }
    // `fileIdx` de addon às vezes aponta um mkv/legenda: em vez de 400 sem saída, tenta o vídeo tocável do pack.
    if (failure instanceof TorrentBadFileIndexError && fileIndex === undefined && stream.fileIdx !== null) {
      try {
        return c.json(await open(undefined));
      } catch (err) {
        failure = err;
      }
    }
    if (failure instanceof TorrentBadFileIndexError) return c.json({ error: failure.message }, 400);
    if (failure instanceof TorrentNoPlayableVideoError) return c.json({ error: failure.message }, 422);
    if (failure instanceof TorrentDisabledError) return c.json({ error: failure.message }, 501);
    // `TorrentUnsafePathError` estende este: caminho hostil também cai aqui.
    if (failure instanceof TorrentUnavailableError) return c.json({ error: failure.message }, 502);
    if (failure instanceof MagnetError) throw new ValidationError(failure.message);
    throw failure;
  }),
);
