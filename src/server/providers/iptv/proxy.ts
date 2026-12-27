import { safeRange } from '../sources/http.ts';
import { relayMedia } from '../sources/service.ts';
import { guardedStream, readText } from './api.ts';
import { headersOf, type StreamHints } from './hints.ts';
import { isManifestType, rewriteManifest, sniffManifest } from './hls.ts';

const MANIFEST_MAX_BYTES = 2 * 1024 * 1024;

const manifestResponse = (body: string): Response =>
  new Response(body, { headers: { 'Content-Type': 'application/vnd.apple.mpegurl', 'Cache-Control': 'no-store' } });

/**
 * Abre o endereço de um canal ou segmento: manifesto HLS volta reescrito (tudo passa pelo proxy), vídeo comum
 * e segmentos seguem como stream com Range. Muito servidor dá `text/plain` ao manifesto, então sem tipo claro
 * de vídeo o começo do corpo decide.
 */
export const serveStream = async (url: string, range: string | undefined, hints: StreamHints = {}): Promise<Response> => {
  const rangeHeader = safeRange(range);
  const { res, finalUrl } = await guardedStream(url, { headers: { ...headersOf(hints), ...(rangeHeader ? { Range: rangeHeader } : {}) } });
  if (res.status !== 200 && res.status !== 206) return relayMedia(res, 'canal fora do ar');
  const type = res.headers.get('content-type') ?? '';
  if (!isManifestType(type, finalUrl) && (/^(?:video|audio|image)\//i.test(type) || /^application\/(?:octet-stream|mp2t)/i.test(type) || /\.(?:ts|m4s|mp4|aac|m4a|key|vtt)$/i.test(new URL(finalUrl).pathname))) {
    return relayMedia(res, 'canal fora do ar');
  }
  const text = await readText(res, MANIFEST_MAX_BYTES);
  if (text === null || !sniffManifest(text)) return Response.json({ error: 'esse canal não é HLS nem vídeo comum; o navegador não toca' }, { status: 502 });
  return manifestResponse(await rewriteManifest(text, finalUrl, hints));
};
