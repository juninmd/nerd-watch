/**
 * Caminhos deste servidor que podem virar o vídeo de uma sala do "assistir junto". O convidado ganha acesso de leitura
 * ao caminho exato da sala, então a lista é fechada: só rotas que entregam bytes de vídeo (torrent, Telegram e fontes
 * como pasta local e Drive, conversão do ffmpeg). Qualquer outra rota `/api` (backup, biblioteca, credenciais) fica de
 * fora mesmo que algum item da biblioteca aponte para ela.
 */
const SHAREABLE_API_PATHS = [
  /^\/api\/torrent\/[A-Za-z0-9]{32,40}\/(?:stream|live)\/\d{1,5}$/,
  /^\/api\/telegram\/channels\/[^/?#%]+\/items\/[^/?#]+\/play$/,
  /^\/api\/media\/[^/?#]+\/[^/?#]+\/(?:file|live)$/,
];

/** `/api/...` com query opcional; recusa `..`, `\`, `#` e barra ou ponto codificados no caminho. */
export const isShareableApiPath = (src: string): boolean => {
  const q = src.indexOf('?');
  const path = q === -1 ? src : src.slice(0, q);
  if (path.includes('..') || src.includes('\\') || src.includes('#') || /%2[ef]/i.test(path)) return false;
  return SHAREABLE_API_PATHS.some((re) => re.test(path));
};
