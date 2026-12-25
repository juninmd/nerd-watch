/**
 * Extras do arquivo que está tocando (`filename`, `videoSize`) e a semelhança entre o nome dele e o release de
 * cada legenda. A sincronia depende de a legenda ser do mesmo release do vídeo: 1080p BluRay e WEB-DL do mesmo
 * filme têm cortes e atrasos diferentes.
 */

export interface VideoExtra {
  filename?: string;
  videoSize?: number;
}

const MAX_FILENAME = 300;
/** 10 TB: acima disso o número não é tamanho de arquivo, é lixo. */
const MAX_VIDEO_SIZE = 10 * 1024 ** 4;

/** Valida o que vem do cliente: texto sem controle e tamanho inteiro positivo. Vazio vira `undefined`. */
export const sanitizeExtra = (raw: { filename?: unknown; videoSize?: unknown }): VideoExtra | undefined => {
  // `toWellFormed` + corte por caractere: surrogate solto faria `encodeURIComponent` lançar `URIError`.
  const filename =
    typeof raw.filename === 'string'
      ? // biome-ignore lint/suspicious/noControlCharactersInRegex: tira caracteres de controle do nome vindo do cliente
        Array.from(raw.filename.toWellFormed().replace(/[\u0000-\u001f\u007f]/g, '').trim()).slice(0, MAX_FILENAME).join('')
      : '';
  const size = typeof raw.videoSize === 'number' ? raw.videoSize : Number.NaN;
  const out: VideoExtra = {};
  if (filename) out.filename = filename;
  if (Number.isInteger(size) && size > 0 && size <= MAX_VIDEO_SIZE) out.videoSize = size;
  return out.filename || out.videoSize ? out : undefined;
};

/** Último segmento do caminho do protocolo: `filename=…&videoSize=….json` (valores codificados). Vazio sem extras. */
export const extraSegment = (extra: VideoExtra | undefined): string => {
  if (!extra) return '';
  const parts: string[] = [];
  if (extra.filename) parts.push(`filename=${encodeURIComponent(extra.filename)}`);
  if (extra.videoSize) parts.push(`videoSize=${extra.videoSize}`);
  return parts.join('&');
};

/** Palavras que todo release tem e não distinguem nada. */
const NOISE = new Set(['mkv', 'mp4', 'avi', 'srt', 'the', 'and', 'web', 'rip', 'sub', 'subs', 'legendado', 'dual']);

const tokens = (text: string): Set<string> =>
  new Set(
    text
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 2 && !NOISE.has(t)),
  );

/** 0 a 1: fração das palavras do release da legenda que aparecem no nome do arquivo (grupo, fonte, resolução, codec). */
export const releaseScore = (filename: string | undefined, release: string): number => {
  if (!filename || !release) return 0;
  const wanted = tokens(release);
  if (wanted.size === 0) return 0;
  const have = tokens(filename);
  let hits = 0;
  for (const t of wanted) if (have.has(t)) hits++;
  return hits / wanted.size;
};
