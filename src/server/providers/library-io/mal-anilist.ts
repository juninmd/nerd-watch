import type { Database } from 'bun:sqlite';
import { ANILIST_BY_MAL_CHUNK, anilistByMalIds, type AnilistSearchItem } from '../anilist.ts';
import { upsertCatalogTitle } from '../../routes/library-title-input.ts';
import type { TitleRow } from '../../types.ts';
import type { MalBatchResolver } from './import-mal.ts';

/** O AniList informa o `idMal` de cada obra: resolve o id do MyAnimeList sem tabela local e cria o título do catálogo na hora. */
const toTitle = (db: Database, m: AnilistSearchItem): TitleRow =>
  upsertCatalogTitle(db, {
    source: 'anilist',
    sourceId: String(m.id),
    mediaType: m.format === 'MOVIE' ? 'movie' : 'tv',
    title: m.title,
    overview: m.overview,
    posterPath: m.imageUrl,
    backdropPath: null,
    releaseDate: m.year ? `${m.year}-01-01` : null,
    voteAverage: m.averageScore === null ? null : m.averageScore / 10,
  });

type ChunkFetcher = (ids: number[]) => Promise<AnilistSearchItem[]>;
let chunkOverride: ChunkFetcher | undefined;
/** Só para testes: troca a consulta ao AniList para a rota não sair para a rede. */
export const setMalChunkFetcherForTests = (fn: ChunkFetcher | undefined): void => {
  chunkOverride = fn;
};

/**
 * Consulta em lotes de 50 (3 chamadas para 142 entradas, dentro do limite de 30/min do AniList). Lote que falha
 * deixa os ids dele sem resposta e marca `failed`: o relatório os lista como "sem correspondência" e avisa.
 * Só cria título para quem o AniList reconheceu; nada é chutado por nome.
 */
export const anilistMalResolver =
  (db: Database, fetchChunk?: ChunkFetcher): MalBatchResolver =>
  async (malIds) => {
    const fetchIds = fetchChunk ?? chunkOverride ?? anilistByMalIds;
    const found = new Map<number, AnilistSearchItem>();
    let failed = false;
    for (let i = 0; i < malIds.length; i += ANILIST_BY_MAL_CHUNK) {
      try {
        for (const item of await fetchIds(malIds.slice(i, i + ANILIST_BY_MAL_CHUNK))) if (item.idMal !== null) found.set(item.idMal, item);
      } catch {
        failed = true;
      }
    }
    const titles = new Map<number, TitleRow>();
    for (const [malId, item] of found) titles.set(malId, toTitle(db, item));
    return { titles, failed };
  };
