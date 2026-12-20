import type Hls from 'hls.js';
import { mediaUrl } from '../platform/tauri.ts';

/** Quantas vezes um erro fatal de rede/mídia é tentado de novo antes de desistir (canal ao vivo oscila). */
const MAX_RECOVERIES = 3;
const NATIVE_TYPE = 'application/vnd.apple.mpegurl';

let active: Hls | null = null;
/** Cada `attachHls`/`detachHls` invalida os anteriores: o import é assíncrono e o item pode mudar no meio. */
let generation = 0;

export const detachHls = (): void => {
  generation++;
  active?.destroy();
  active = null;
};

/** O servidor diz se o canal é HLS; Safari toca sozinho, o resto precisa do hls.js. Safari/WebKit nativo evita carregar a lib. */
const hasNativeHls = (el: HTMLVideoElement): boolean => el.canPlayType(NATIVE_TYPE) !== '';

/**
 * Liga o `<video>` a um stream HLS. Devolve `false` quando nada neste navegador toca HLS (o chamador mostra o aviso).
 * `onFatal` é chamado uma vez, só depois de esgotar as tentativas.
 */
export const attachHls = async (el: HTMLVideoElement, src: string, onFatal: (message: string) => void): Promise<boolean> => {
  detachHls();
  const mine = generation;
  if (hasNativeHls(el)) {
    el.src = src;
    return true;
  }
  const { default: HlsLib } = await import('hls.js');
  if (mine !== generation) return true;
  if (!HlsLib.isSupported()) return false;
  // Sem worker: o CSP da casca não libera `worker-src blob:` e um canal só decodifica um stream de cada vez.
  const hls = new HlsLib({ enableWorker: false, lowLatencyMode: false });
  active = hls;
  let recoveries = 0;
  hls.on(HlsLib.Events.ERROR, (_event, data) => {
    if (!data.fatal || mine !== generation) return;
    if (data.type !== HlsLib.ErrorTypes.OTHER_ERROR && recoveries < MAX_RECOVERIES) {
      recoveries++;
      if (data.type === HlsLib.ErrorTypes.MEDIA_ERROR) hls.recoverMediaError();
      else hls.startLoad();
      return;
    }
    detachHls();
    onFatal('esse canal não respondeu; ele pode estar fora do ar');
  });
  hls.loadSource(mediaUrl(src));
  hls.attachMedia(el);
  return true;
};
