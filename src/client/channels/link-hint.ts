import { parseMediaName } from '../../server/media-name/parse.ts';

/** O que o nome do vídeo diz sobre a série e o episódio: base da sugestão "achar a série" nos canais. */
export interface LinkHint {
  title: string;
  year: number | null;
  season: number;
  episode: number;
  /** O nome não trazia temporada: assumimos 1, e o diálogo deixa o usuário corrigir. */
  seasonAssumed: boolean;
}

/** Nome do arquivo primeiro, como no vínculo automático do servidor; sem título ou sem episódio não há dica. */
export const linkHintOf = (item: { fileName?: string | null; caption?: string | null }): LinkHint | null => {
  for (const text of [item.fileName, item.caption]) {
    if (!text?.trim()) continue;
    const p = parseMediaName(text);
    if (!p.title.trim() || p.episode === undefined) continue;
    return { title: p.title.trim(), year: p.year ?? null, season: p.season ?? 1, episode: p.episode, seasonAssumed: p.season === undefined };
  }
  return null;
};
