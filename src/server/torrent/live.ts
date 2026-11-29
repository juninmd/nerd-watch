import { binaryStatus } from '../media/binaries.ts';
import { torrentLiveArgs } from '../media/args.ts';
import { streamFfmpeg } from '../media/live.ts';
import { isConvertibleVideo } from '../media/playable.ts';
import { createSlots } from '../media/process.ts';
import { mediaSettings } from '../media/settings.ts';
import { openTorrentStream, resolveStreamTarget } from './engine.ts';

const settings = mediaSettings();
const slots = createSlots(settings.maxJobs);

/** O servidor consegue converter (ffmpeg achado e conversão ligada)? Decide se mkv entra na lista de arquivos. */
export const torrentConversionAvailable = (): boolean => binaryStatus(settings).ok;

/**
 * Serve um arquivo de torrent que o navegador não toca (mkv...) convertido ao vivo para H.264/AAC em MP4
 * fragmentado. A entrada é o stream do próprio torrent no stdin do ffmpeg, então nada vai para o disco além
 * do que o motor P2P já baixa; fechar a aba cancela a resposta, mata o ffmpeg e libera o pedaço lido.
 * Sem seek: o `Range` é ignorado (`Accept-Ranges: none`), a barra só anda para o que já chegou.
 */
export const serveTorrentLive = (infoHash: string, fileIndex: number): Response => {
  const status = binaryStatus(settings);
  if (!status.ok) return Response.json({ error: status.reason }, { status: 501 });

  const target = resolveStreamTarget(infoHash, fileIndex, isConvertibleVideo);
  if (!target) return Response.json({ error: 'arquivo não convertível ou torrent não está aberto' }, { status: 404 });

  const source = openTorrentStream(infoHash, fileIndex, 0, target.length - 1);
  if (!source) return Response.json({ error: 'torrent não está aberto' }, { status: 404 });

  const result = streamFfmpeg({ bins: status.bins, slots, idleMs: settings.idleMs }, torrentLiveArgs, source);
  if ('busy' in result) {
    void source.cancel().catch(() => undefined);
    return Response.json(
      { error: 'todos os processos de conversão estão ocupados; tente de novo em instantes' },
      { status: 503, headers: { 'Retry-After': '15' } },
    );
  }
  return result;
};
