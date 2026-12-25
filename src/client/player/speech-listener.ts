import { FRAME_MS } from './speech-align.ts';
import type { SpeechSource } from './speech-sync.ts';

/**
 * Ouve o áudio do `<video>` para a sincronia pela fala. Usa `captureStream()`, que COPIA o som: o vídeo continua
 * tocando pelo caminho normal. (`createMediaElementSource` desviaria o som para o Web Audio, e um vídeo de outro
 * site sem CORS ficaria mudo para sempre naquele elemento; por isso não é usado.)
 *
 * Mede só a energia na faixa da voz (300 Hz a 3,4 kHz), por quadro do tempo do vídeo. Nada sai do aparelho.
 */

/** Amostra a cada 50 ms: dois por quadro de 100 ms, e o analisador cobre ~43 ms a 48 kHz. */
const SAMPLE_MS = 50;

type CapturableVideo = HTMLVideoElement & { captureStream?: () => MediaStream };

/**
 * Vídeo de outro site sem CORS: o navegador entrega a captura muda (ou recusa). O app não pede CORS a ninguém, então
 * só `blob:` e a própria origem são ouvíveis. Exportado para teste.
 */
export const audibleSource = (src: string, origin: string): boolean => {
  if (!src) return false;
  if (src.startsWith('blob:') || src.startsWith('data:')) return true;
  try {
    return new URL(src, origin).origin === origin;
  } catch {
    return false;
  }
};

export const createSpeechListener = (video: () => HTMLVideoElement | null): SpeechSource => {
  const sums = new Map<number, { total: number; count: number }>();
  let ctx: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let input: AudioNode | null = null;
  let stream: MediaStream | null = null;
  let tapped: HTMLVideoElement | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  let blocked: 'browser' | 'source' | null = null;
  let buffer: Float32Array<ArrayBuffer> | null = null;

  const resumeOnGesture = (): void => {
    if (ctx?.state !== 'suspended') return;
    // Política de autoplay: o contexto só roda depois de um gesto. O som do vídeo não depende dele.
    const resume = () => void ctx?.resume().catch(() => undefined);
    document.addEventListener('pointerdown', resume, { once: true, capture: true });
    document.addEventListener('keydown', resume, { once: true, capture: true });
  };

  const graph = (): { ctx: AudioContext; analyser: AnalyserNode } | null => {
    if (ctx && analyser) return { ctx, analyser };
    const Ctor = window.AudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
    const highpass = ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.value = 300;
    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.value = 3_400;
    analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    highpass.connect(lowpass).connect(analyser);
    input = highpass;
    // Sem `connect(ctx.destination)`: só mede, não toca nada (o vídeo já toca o próprio som).
    void ctx.resume().catch(() => undefined);
    resumeOnGesture();
    return { ctx, analyser };
  };

  let source: MediaStreamAudioSourceNode | null = null;
  const plug = (): void => {
    if (!stream || !ctx || !input) return;
    const track = stream.getAudioTracks()[0];
    source?.disconnect();
    source = null;
    if (!track) return;
    // Um stream só com a faixa atual: ao trocar de arquivo, o navegador troca a faixa e religamos.
    source = ctx.createMediaStreamSource(new MediaStream([track]));
    source.connect(input);
  };

  const tap = (el: HTMLVideoElement): boolean => {
    if (tapped === el && stream) return true;
    const capture = (el as CapturableVideo).captureStream;
    if (typeof capture !== 'function' || !window.AudioContext) {
      blocked = 'browser';
      return false;
    }
    if (!graph()) {
      blocked = 'browser';
      return false;
    }
    try {
      stream = capture.call(el);
    } catch {
      // Chrome recusa capturar mídia de outra origem sem CORS: legenda segue, só sem sincronia pela fala.
      blocked = 'source';
      return false;
    }
    tapped = el;
    stream.addEventListener('addtrack', plug);
    stream.addEventListener('removetrack', plug);
    plug();
    return true;
  };

  const sample = (): void => {
    const el = video();
    if (!el || el.paused || el.seeking || el.ended || el.muted || el.volume === 0 || !analyser || ctx?.state !== 'running') return;
    if (!source) plug();
    if (!source) return;
    buffer ??= new Float32Array(analyser.fftSize);
    analyser.getFloatTimeDomainData(buffer);
    let power = 0;
    for (const v of buffer) power += v * v;
    power /= buffer.length;
    const frame = Math.floor((el.currentTime * 1000) / FRAME_MS);
    const cell = sums.get(frame);
    if (cell) {
      cell.total += power;
      cell.count += 1;
    } else sums.set(frame, { total: power, count: 1 });
  };

  return {
    start: () => {
      const el = video();
      if (!el || timer !== undefined) return;
      blocked = null;
      if (!audibleSource(el.currentSrc || el.src, location.origin)) {
        blocked = 'source';
        return;
      }
      if (!tap(el)) return;
      if (ctx?.state === 'suspended') {
        void ctx.resume().catch(() => undefined);
        resumeOnGesture();
      }
      timer = setInterval(sample, SAMPLE_MS);
    },
    stop: () => {
      if (timer !== undefined) clearInterval(timer);
      timer = undefined;
      // Sem ouvir, o contexto fica parado: nada de processar áudio em segundo plano o resto da sessão.
      if (ctx?.state === 'running') void ctx.suspend().catch(() => undefined);
    },
    clear: () => {
      sums.clear();
      blocked = null;
    },
    frames: () => {
      const out = new Map<number, number>();
      for (const [frame, cell] of sums) out.set(frame, cell.total / cell.count);
      return out;
    },
    blocked: () => blocked,
  };
};
