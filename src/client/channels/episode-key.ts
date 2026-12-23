/**
 * Temporada e episódio lidos da legenda (ou do nome do arquivo) de um vídeo do Telegram. Canais de série e anime
 * postam fora de ordem (reupload, episódio que faltou), então a data de postagem não serve para assistir na sequência.
 * Ideia original do PR #386; aqui com parte como desempate e sem tomar resolução ou ano por número de episódio.
 */
export interface EpisodeKey {
  season: number;
  episode: number;
  /** "Parte 2" de um mesmo episódio; 0 quando a legenda não fala em parte. */
  part: number;
}

// S01E02, T01E02 (temporada), s1.e2, S01 E02.
const SEASON_EP = /\b[ST]0*(\d{1,3})[\s._-]*E0*(\d{1,4})\b/i;
// 1x02. Até dois dígitos antes do "x": resolução (720x480, 1920x1080) não casa.
const X_EP = /(?<![\dx])0*(\d{1,2})x0*(\d{1,4})\b(?!x)/i;
// "Temporada 2", "Season 2", "Temp. 2" ou "2ª temporada".
const SEASON_WORD = /\b(?:temporada|season|temp\.?)\s*0*(\d{1,3})\b/i;
const SEASON_ORDINAL = /\b0*(\d{1,3})\s*[ªºa°]?\s*temporada\b/i;
// Palavra de episódio: "Episódio 10", "Ep. 2", "Capítulo 3", "Aula 4".
const EP_WORD = /\b(?:epis[oó]dio|episode|ep\.?|cap[ií]tulo|cap\.?|aula)\s*#?\s*0*(\d{1,4})\b/i;
const PART_WORD = /\b(?:parte|part|pt\.?)\s*#?\s*0*(\d{1,3})\b/i;
const E_SHORT = /\bE0*(\d{1,4})\b/i;
// "#03" ou "[03]" (sem "p" depois: "[1080p]" não casa).
const HASH_OR_BRACKET = /(?:^|\s)(?:#|\[)(?:ep\.?\s*)?0*(\d{1,4})(?:\]|(?![\w]))/i;
// "01 - Abertura", "3) Final": número no começo da primeira linha, seguido de separador.
const LEADING_NUM = /^0*(\d{1,3})\s*[-–—.):]\s/;

const num = (m: RegExpExecArray | null): number | null => (m?.[1] !== undefined ? Number(m[1]) : null);

/** Ano (1900–2099) entre colchetes ou com # é data, não episódio: "[2026]" e "#2025" ficam de fora. */
const notYear = (n: number | null): number | null => (n !== null && n >= 1900 && n <= 2099 ? null : n);

const seasonOf = (text: string): number | null => num(SEASON_WORD.exec(text)) ?? num(SEASON_ORDINAL.exec(text));

const episodeOf = (text: string, firstLine: string): number | null =>
  num(EP_WORD.exec(text)) ?? num(E_SHORT.exec(text)) ?? notYear(num(HASH_OR_BRACKET.exec(text))) ?? num(LEADING_NUM.exec(firstLine));

/** Lê uma linha ou a legenda inteira; null quando não acha nem episódio nem parte. */
const parseText = (text: string, firstLine: string): EpisodeKey | null => {
  const part = num(PART_WORD.exec(text));
  const se = SEASON_EP.exec(text) ?? X_EP.exec(text);
  if (se) return { season: Number(se[1]), episode: Number(se[2]), part: part ?? 0 };
  const episode = episodeOf(text, firstLine);
  // Só "Parte 2" (sem episódio): a parte faz o papel de episódio, como em filmes divididos.
  if (episode === null) return part === null ? null : { season: seasonOf(text) ?? 1, episode: part, part: 0 };
  return { season: seasonOf(text) ?? 1, episode, part: part ?? 0 };
};

/**
 * Procura primeiro na linha do título (a descrição pode citar outro episódio, "veja o ep 5"); se o título não diz,
 * usa a legenda inteira ("Temporada 2\nEp 1"). Temporada que só aparece na descrição vale para o episódio do título.
 */
export const parseEpisodeKey = (caption: string | null | undefined): EpisodeKey | null => {
  if (!caption?.trim()) return null;
  const firstLine = caption.split('\n').find((l) => l.trim().length > 0)?.trim() ?? '';
  const fromTitle = parseText(firstLine, firstLine);
  if (fromTitle && seasonOf(firstLine) === null && !SEASON_EP.test(firstLine) && !X_EP.test(firstLine)) {
    const season = seasonOf(caption);
    return season === null ? fromTitle : { ...fromTitle, season };
  }
  return fromTitle ?? parseText(caption, firstLine);
};

/** Chave do vídeo: a legenda manda; sem legenda, o nome do arquivo ("Serie.S01E02.mkv") também serve. */
export const episodeKeyOf = (item: { caption?: string | null; fileName?: string | null }): EpisodeKey | null =>
  parseEpisodeKey(item.caption) ?? parseEpisodeKey(item.fileName?.replace(/[._]/g, ' '));

/** Temporada, episódio e parte, nessa ordem; vídeo sem número fica depois dos numerados. */
export const compareEpisodeKeys = (a: EpisodeKey | null, b: EpisodeKey | null): number => {
  if (a && b) return a.season - b.season || a.episode - b.episode || a.part - b.part;
  if (a) return -1;
  if (b) return 1;
  return 0;
};
