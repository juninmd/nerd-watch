import { getSkipTimes } from '../api/skip-times.ts';
import { getTitleStreams } from '../api/stremio.ts';
import { hdStill } from './episode-play-model.ts';
import type { PlayContext } from './play-context.ts';
import { skipTimesQuery } from './use-skip-times.ts';

/**
 * Pré-carga do próximo episódio. Perto do fim, a tela pede ao servidor o que a próxima vai precisar: as
 * fontes dos addons, os trechos de abertura/créditos e a capa. O servidor guarda a resposta dos addons em
 * cache (`providers/stremio/cache.ts`), então quando o próximo episódio abre, "Procurando fontes…" responde
 * do cache em vez de esperar cada addon de novo. Nenhum byte de vídeo é baixado antes da hora.
 */

/**
 * Antecedência, em segundos, antes do fim (ou do começo dos créditos). Fica abaixo do cache padrão de
 * resposta de addon no servidor (60 s) mesmo somada à contagem do próximo (até 15 s): quando a tela troca,
 * a resposta ainda vale.
 */
export const PRELOAD_LEAD_S = 45;

/**
 * Segundo do vídeo em que a pré-carga começa: `PRELOAD_LEAD_S` antes dos créditos (ou do fim, sem créditos),
 * nunca antes da metade, para um vídeo curto ou uma barra arrastada no começo não buscar o próximo à toa.
 * Duração desconhecida (ao vivo, metadados ainda não chegaram) não pré-carrega.
 */
export const preloadAt = (duration: number, creditsAt: number | null): number | null => {
  if (!Number.isFinite(duration) || duration <= 0) return null;
  const end = creditsAt !== null && creditsAt > 0 && creditsAt < duration ? creditsAt : duration;
  return Math.max(duration / 2, end - PRELOAD_LEAD_S);
};

export interface PreloadDeps {
  streams: typeof getTitleStreams;
  skipTimes: typeof getSkipTimes;
  /** Esquenta a capa no cache do navegador; quem pediu economia de dados não recebe. */
  image: (url: string) => void;
}

const saveData = (): boolean =>
  Boolean((navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData);

const defaultDeps: PreloadDeps = {
  streams: getTitleStreams,
  skipTimes: getSkipTimes,
  image: (url) => {
    if (saveData()) return;
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
  },
};

export type PreloadResult = 'ok' | 'missing' | 'unavailable';

/**
 * Busca o que o próximo episódio vai pedir. Falha de rede não sobe: a próxima tela refaz tudo como antes.
 * `missing`: o número não existe na temporada (a tela do player encaixa sozinha); `unavailable`: sem id
 * para consultar addons (série da TVmaze sem IMDb).
 */
export const preloadNextEpisode = async (
  ctx: Pick<PlayContext, 'episodes' | 'query' | 'seriesTitle'>,
  next: { season: number; episode: number },
  deps: PreloadDeps = defaultDeps,
): Promise<PreloadResult> => {
  const list = await ctx.episodes(next.season).catch(() => []);
  const ep = list.find((e) => e.number === next.episode);
  if (!ep) return 'missing';
  const still = hdStill(ep.stillUrl);
  if (still) deps.image(still);
  const streams = ctx.query(ep);
  if ('unavailable' in streams) return 'unavailable';
  const skip = skipTimesQuery(ctx, ep);
  await Promise.allSettled([deps.streams(streams), skip ? deps.skipTimes(skip) : Promise.resolve()]);
  return 'ok';
};
