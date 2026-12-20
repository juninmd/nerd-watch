/**
 * Segunda legenda, para estudar idiomas: duas falas na tela ao mesmo tempo (por exemplo, inglês em cima e
 * português embaixo). Puro: marca o texto da segunda e decide qual opção serve de segunda.
 */

/** Classe que o `::cue(.nw-second)` do player.css pinta diferente da legenda principal. */
export const SECOND_CUE_CLASS = 'nw-second';

const TIMING = /-->/;

/**
 * Envolve o texto de cada fala em `<c.nw-second>`. Só as linhas de texto mudam: cabeçalho, número e tempo ficam
 * iguais. O texto já chega convertido e escapado (srt-vtt.ts), então a tag não abre brecha para markup de fora.
 */
export const markSecondary = (vtt: string): string => {
  const out: string[] = [];
  let inCue = false;
  for (const line of vtt.split(/\r?\n/)) {
    if (line.trim() === '') {
      inCue = false;
      out.push(line);
      continue;
    }
    if (TIMING.test(line)) {
      inCue = true;
      out.push(line);
      continue;
    }
    out.push(inCue ? `<c.${SECOND_CUE_CLASS}>${line}</c>` : line);
  }
  return out.join('\n');
};

/**
 * Qual opção vira a segunda legenda ao abrir um vídeo: a do idioma guardado, desde que não seja o mesmo idioma
 * da principal (duas legendas iguais na tela só atrapalham). Null quando não há.
 */
export const secondChoice = (
  options: { id: string; code: string | null }[],
  language: string | null,
  primaryId: string,
): string | null => {
  if (!language) return null;
  const primary = options.find((o) => o.id === primaryId);
  const pick = options.find((o) => o.id !== primaryId && o.code === language);
  if (!pick || (primary?.code && primary.code === pick.code)) return null;
  return pick.id;
};
