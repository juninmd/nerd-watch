import { searchSubtitles } from '../api/index.ts';
import { type CaptionContext, firstPerLanguage } from './player-captions-model.ts';
import { type CaptionOption, DISABLED_TEXT, resultOption } from './player-captions-options.ts';

/** Busca de legendas do título aberto, já em opções do menu (uma por idioma) e com a frase de cada resultado. */

export type SearchState = 'idle' | 'busy' | 'done' | 'disabled' | 'empty' | 'error';

export interface SearchOutcome {
  state: Exclude<SearchState, 'idle' | 'busy'>;
  message: string;
  options: CaptionOption[];
}

export const searchCaptionOptions = async (ctx: CaptionContext): Promise<SearchOutcome> => {
  let data: Awaited<ReturnType<typeof searchSubtitles>>;
  try {
    data = await searchSubtitles({
      query: ctx.query,
      tmdbId: ctx.tmdbId,
      imdbId: ctx.imdbId,
      mediaType: ctx.mediaType,
      season: ctx.season ?? null,
      episode: ctx.episode ?? null,
      filename: ctx.filename,
      videoSize: ctx.videoSize,
    });
  } catch {
    return { state: 'error', message: 'não foi possível buscar legendas agora', options: [] };
  }
  if (!data.enabled) {
    return { state: 'disabled', message: DISABLED_TEXT[data.reason ?? ''] ?? 'Busca de legenda indisponível.', options: [] };
  }
  if (data.results.length === 0) return { state: 'empty', message: 'nenhuma legenda encontrada para este título', options: [] };
  return { state: 'done', message: '', options: firstPerLanguage(data.results).map((r) => resultOption(r, data.imdbId, ctx)) };
};
